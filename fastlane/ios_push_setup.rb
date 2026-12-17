# Wire rich push into the freshly regenerated Capacitor iOS project (2026-10-02, card 2026-10-08).
#
# `npx cap add ios` regenerates ios/ on every CI run (it is never committed), so
# — like the entitlements and Info.plist stamps — everything native here is
# re-applied each build from the committed sources in ios-native/:
#
#   1. App target: CCNotificationCategories.swift + notification_categories.json
#      (one UNNotificationCategory per backend catalog push type). Its register() call
#      REPLACES the stamp-ios-push.mjs registration call, so categories are registered once.
#   2. NotificationService app-extension target (ai.coachcompass.app.NotificationService):
#      logo + per-type badge + summary card attachment.
#   3. NotificationContent app-extension target (ai.coachcompass.app.NotificationContent):
#      the long-press card (logo, facts, why, toggles, buttons) for the manifest's cardCategories.
#   Both extensions are embedded in the app and signed by the beta lane.
#
# Usage (repo root, after `npx cap sync ios`, on the mac runner):
#   MARKETING_VERSION=1.2.54 BUILD_NUMBER=123 ruby fastlane/ios_push_setup.rb
# Idempotent: a second run changes nothing. Any missing anchor aborts the build
# loudly instead of shipping a binary without the feature.
require "fileutils"
require "json"
require "xcodeproj"

ROOT = File.expand_path("..", __dir__)
IOS = File.join(ROOT, "ios", "App")
NATIVE = File.join(ROOT, "ios-native")
APP_BUNDLE = "ai.coachcompass.app"
MARKETING = ENV.fetch("MARKETING_VERSION")
BUILD = ENV.fetch("BUILD_NUMBER")
MANIFEST = File.join(NATIVE, "App", "notification_categories.json")

# name => [sources, principal file]
EXTENSIONS = {
  "NotificationService" => %w[NotificationService.swift],
  "NotificationContent" => %w[NotificationViewController.swift],
}.freeze
# Bundle resources per extension. 2026-10-28: the card loads from MainInterface.storyboard
# (NSExtensionMainStoryboard), as Xcode's template does; the principal-class path drew blank.
RESOURCES = {
  "NotificationContent" => %w[MainInterface.storyboard],
}.freeze
# Frameworks each extension must load at launch (see the -needed_framework note below).
LINKED_FRAMEWORKS = {
  "NotificationService" => %w[UserNotifications],
  "NotificationContent" => %w[UserNotifications UserNotificationsUI],
}.freeze

def fail!(msg)
  abort("ios_push_setup: #{msg}")
end

def plist_buddy(plist, command)
  system("/usr/libexec/PlistBuddy", "-c", command, plist)
end

# --- 1. copy committed native sources into the generated tree -------------
FileUtils.cp(File.join(NATIVE, "App", "CCNotificationCategories.swift"), File.join(IOS, "App"))
FileUtils.cp(MANIFEST, File.join(IOS, "App"))
EXTENSIONS.each do |name, sources|
  FileUtils.mkdir_p(File.join(IOS, name))
  (sources + RESOURCES.fetch(name, []) + ["Info.plist"]).each do |f|
    src = File.join(NATIVE, name, f)
    fail!("missing #{src}") unless File.exist?(src)
    FileUtils.cp(src, File.join(IOS, name))
  end
end

project = Xcodeproj::Project.open(File.join(IOS, "App.xcodeproj"))
app = project.targets.find { |t| t.name == "App" } || fail!("App target not found")
app_group = project.main_group.find_subpath("App", false) || fail!("App group not found")

# --- 2. category registration in the App target -------------------------------
unless app_group.files.any? { |f| f.path == "CCNotificationCategories.swift" }
  app.source_build_phase.add_file_reference(app_group.new_reference("CCNotificationCategories.swift"), true)
end
unless app_group.files.any? { |f| f.path == "notification_categories.json" }
  app.resources_build_phase.add_file_reference(app_group.new_reference("notification_categories.json"), true)
end

delegate = File.join(IOS, "App", "AppDelegate.swift")
source = File.read(delegate)
unless source.include?("CCNotificationCategories.register()")
  # One registration: replace the stamp's call (its function body stays as dead fallback code),
  # else insert at the top of didFinishLaunching.
  patched = source.sub(/^(\s*)registerCoachCompassNotificationActions\(\)\s*$/) do
    "#{Regexp.last_match(1)}CCNotificationCategories.register()"
  end
  if patched == source
    patched = source.sub(/(didFinishLaunchingWithOptions[^{]*\{\n)/) do
      "#{Regexp.last_match(1)}        CCNotificationCategories.register()\n"
    end
  end
  fail!("AppDelegate didFinishLaunching anchor not found") if patched == source
  File.write(delegate, patched)
end

# --- 3. extension targets ---------------------------------------------------------
embed = app.copy_files_build_phases.find { |p| p.name == "Embed Foundation Extensions" }
unless embed
  embed = app.new_copy_files_build_phase("Embed Foundation Extensions")
  embed.symbol_dst_subfolder_spec = :plug_ins
  # Keep the embed ahead of the CocoaPods script phases (avoids Xcode's
  # "Cycle inside App" error when extensions embed after run scripts).
  app.build_phases.move(embed, app.build_phases.index(app.resources_build_phase) + 1)
end

EXTENSIONS.each do |name, sources|
  target = project.targets.find { |t| t.name == name }
  unless target
    target = project.new_target(:app_extension, name, :ios, "15.0", nil, :swift)
    group = project.main_group.new_group(name, name)
    target.add_file_references(sources.map { |f| group.new_reference(f) })
    target.add_resources(RESOURCES.fetch(name, []).map { |f| group.new_reference(f) })
    group.new_reference("Info.plist")
    app.add_dependency(target)
    embed.add_file_reference(target.product_reference, true).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
  end
  target.build_configurations.each do |config|
    s = config.build_settings
    s["PRODUCT_BUNDLE_IDENTIFIER"] = "#{APP_BUNDLE}.#{name}"
    s["PRODUCT_NAME"] = "$(TARGET_NAME)"
    s["INFOPLIST_FILE"] = "#{name}/Info.plist"
    s["GENERATE_INFOPLIST_FILE"] = "NO"
    s["SWIFT_VERSION"] = "5.0"
    s["IPHONEOS_DEPLOYMENT_TARGET"] = "15.0"
    s["TARGETED_DEVICE_FAMILY"] = "1,2"
    s["SKIP_INSTALL"] = "YES"
    s["APPLICATION_EXTENSION_API_ONLY"] = "YES"
    s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
    s["MARKETING_VERSION"] = MARKETING
    s["CURRENT_PROJECT_VERSION"] = BUILD
    s["VERSIONING_SYSTEM"] = "apple-generic"
    s["CODE_SIGN_STYLE"] = "Manual"
  end
  # 2026-11-10 root cause of the card never drawing on any phone: the content extension's binary did not
  # load UserNotificationsUI, so ExtensionFoundation trapped at launch with "Unable to find
  # NSExtensionContextClass (_UNNotificationContentExtensionVendorContext) in extension bundle - did you
  # link the framework that declares the extension point?" and iOS fell back to its plain view. Swift's
  # `import UserNotificationsUI` only auto-links, and the linker drops an auto-linked framework no symbol
  # is used from (the card only adopts the protocol). Xcode's template links it explicitly; so do we,
  # and force-load it (-needed_framework) so it can never be stripped again.
  frameworks = LINKED_FRAMEWORKS.fetch(name, [])
  unless frameworks.empty?
    existing = target.frameworks_build_phase.files_references.compact.map(&:path).compact
    frameworks.each do |fw|
      target.add_system_framework(fw) unless existing.any? { |p| p.end_with?("#{fw}.framework") }
    end
    target.build_configurations.each do |config|
      flags = Array(config.build_settings["OTHER_LDFLAGS"] || "$(inherited)")
      frameworks.each do |fw|
        flags += ["-Xlinker", "-needed_framework", "-Xlinker", fw] unless flags.each_cons(4).include?(["-Xlinker", "-needed_framework", "-Xlinker", fw])
      end
      config.build_settings["OTHER_LDFLAGS"] = flags
    end
  end

  # The extension's versions must equal the app's or App Store validation rejects
  # the upload; stamp them literally (the beta lane's agvtool also bumps the
  # build setting to the same BUILD_NUMBER).
  plist = File.join(IOS, name, "Info.plist")
  [["CFBundleShortVersionString", MARKETING], ["CFBundleVersion", BUILD]].each do |key, value|
    plist_buddy(plist, "Set :#{key} #{value}") || fail!("could not stamp #{key} in #{name}")
  end
end
RESOURCES.each do |name, files|
  target = project.targets.find { |t| t.name == name } || fail!("#{name} target not found")
  files.each do |f|
    next if target.resources_build_phase.files_references.any? { |r| r && r.path == f }
    fail!("#{f} is not in the #{name} resources phase")
  end
end
project.save

# The card's categories come from the exported manifest (myc push catalog CARD_CATEGORIES).
card_plist = File.join(IOS, "NotificationContent", "Info.plist")
categories = JSON.parse(File.read(MANIFEST)).fetch("cardCategories")
fail!("manifest has no cardCategories") if categories.empty?
categories |= %w[EW_OWNER_UPDATE] # kit category on every app: the owner's release note
key = ":NSExtension:NSExtensionAttributes:UNNotificationExtensionCategory"
plist_buddy(card_plist, "Delete #{key}")
plist_buddy(card_plist, "Add #{key} array") || fail!("could not reset the card categories")
categories.each_with_index do |category, i|
  plist_buddy(card_plist, "Add #{key}:#{i} string #{category}") || fail!("could not add #{category}")
end

puts "ios_push_setup: categories registered once from #{File.basename(NATIVE)}/App/notification_categories.json; " \
     "#{EXTENSIONS.keys.join(' + ')} embedded (card for #{categories.size} categories), version #{MARKETING} (#{BUILD})"
