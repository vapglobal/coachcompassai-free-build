# EngineWare Apple platforms kit 1.4.0 - prove the watch face complications are inside the signed .ipa.
#
# Runs on the mac runner right after the build, before the upload. It opens the exported .ipa and fails the build
# unless the WidgetKit extension is embedded in the watch app, carries the right bundle id and version, and the
# watch app and the extension are signed for the same shared keychain group (the only way the face gets its value).
# The lines it prints are the proof kept in the build log.
#
# Usage (repo root):
#   IPA_PATH=App.ipa APP_BUNDLE=ai.coachcompass.app ruby native/apple-platforms-kit/setup/verify_complications.rb
# Optional: WATCH_TARGET (EWWatch), WATCH_BUNDLE_SUFFIX (watchkitapp), WATCH_COMPLICATIONS_TARGET
#           (EWWatchComplications), WATCH_COMPLICATIONS_SUFFIX (complications).
require "open3"
require "tmpdir"

lambda do
  die = ->(msg) { abort("complications_verify: #{msg}") }
  ipa = ENV["IPA_PATH"].to_s
  die.call("IPA_PATH is not set or the file is missing") unless !ipa.empty? && File.exist?(ipa)
  watch_target = ENV.fetch("WATCH_TARGET", "EWWatch")
  comp_target = ENV.fetch("WATCH_COMPLICATIONS_TARGET", "EWWatchComplications")
  watch_bundle = "#{ENV.fetch('APP_BUNDLE')}.#{ENV.fetch('WATCH_BUNDLE_SUFFIX', 'watchkitapp')}"
  comp_bundle = "#{watch_bundle}.#{ENV.fetch('WATCH_COMPLICATIONS_SUFFIX', 'complications')}"

  plist = lambda do |bundle, key|
    out, status = Open3.capture2e("/usr/libexec/PlistBuddy", "-c", "Print :#{key}", File.join(bundle, "Info.plist"))
    status.success? ? out.strip : nil
  end
  # The keychain groups a bundle is really signed for; nil when codesign gave nothing readable.
  groups = lambda do |bundle|
    xml = ""
    [["--entitlements", "-", "--xml"], ["--entitlements", ":-"]].each do |flags|
      out, _err, status = Open3.capture3("codesign", "-d", *flags, bundle)
      xml = out.to_s.dup.force_encoding("BINARY")
      break if status.success? && xml.include?("<plist")
    end
    next nil unless xml.include?("<plist")
    body = xml[%r{<key>keychain-access-groups</key>\s*<array>(.*?)</array>}m, 1]
    body ? body.scan(%r{<string>(.*?)</string>}m).flatten : []
  end

  Dir.mktmpdir("ew-complications") do |tmp|
    system("unzip", "-q", "-o", ipa, "-d", tmp) || die.call("could not unzip #{ipa}")
    watch_app = Dir.glob(File.join(tmp, "Payload", "*.app", "Watch", "#{watch_target}.app")).first
    die.call("watch app #{watch_target}.app is not in the ipa") unless watch_app
    watch_id = plist.call(watch_app, "CFBundleIdentifier")
    die.call("watch app bundle id is #{watch_id.inspect}, expected #{watch_bundle}") unless watch_id == watch_bundle
    appex = File.join(watch_app, "PlugIns", "#{comp_target}.appex")
    die.call("#{comp_target}.appex is not embedded in #{watch_target}.app/PlugIns") unless File.directory?(appex)

    id = plist.call(appex, "CFBundleIdentifier")
    die.call("extension bundle id is #{id.inspect}, expected #{comp_bundle}") unless id == comp_bundle
    point = plist.call(appex, "NSExtension:NSExtensionPointIdentifier")
    die.call("extension point is #{point.inspect}, expected com.apple.widgetkit-extension") unless point == "com.apple.widgetkit-extension"
    %w[CFBundleShortVersionString CFBundleVersion].each do |key|
      mine, parent = plist.call(appex, key), plist.call(watch_app, key)
      die.call("#{key} differs: extension #{mine.inspect}, watch app #{parent.inspect}") unless mine && mine == parent
    end

    app_group, ext_group = plist.call(watch_app, "EWKeychainGroup"), plist.call(appex, "EWKeychainGroup")
    die.call("EWKeychainGroup differs: watch app #{app_group.inspect}, extension #{ext_group.inspect}") unless app_group && app_group == ext_group
    unless app_group.match?(/\A[A-Z0-9]{10}\.#{Regexp.escape(watch_bundle)}\.shared\z/)
      die.call("EWKeychainGroup did not expand to <prefix>.#{watch_bundle}.shared: #{app_group.inspect}")
    end
    { watch_target => watch_app, comp_target => appex }.each do |name, bundle|
      signed = groups.call(bundle)
      die.call("could not read the signed entitlements of #{name}") if signed.nil?
      die.call("#{name} is not signed for keychain group #{app_group} (has #{signed.inspect})") unless signed.include?(app_group)
    end

    version = "#{plist.call(appex, 'CFBundleShortVersionString')} (#{plist.call(appex, 'CFBundleVersion')})"
    puts "complications_verify: OK #{comp_target}.appex inside #{watch_target}.app/PlugIns"
    puts "complications_verify: OK bundle #{id}, extension point #{point}, version #{version}"
    puts "complications_verify: OK watch app and extension both signed for the shared keychain group " \
         "<prefix>.#{watch_bundle}.shared"
  end
end.call
