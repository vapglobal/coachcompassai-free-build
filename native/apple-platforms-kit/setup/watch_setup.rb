# EngineWare Apple platforms kit - wire the watch app into a freshly regenerated Capacitor iOS project.
#
# `npx cap add ios` regenerates ios/ on every CI run, so this re-applies everything each build, after
# `npx cap sync ios` and the push setup, on the mac runner:
#   1. App target: EWWatchPlugin.swift + EWBridgeViewController.swift; Main.storyboard -> EWBridgeViewController.
#   2. watchOS app target <WATCH_TARGET> (bundle <APP_BUNDLE>.<suffix>): kit watch sources + core, the app's
#      watch_config.json, notification_categories.json, and an AppIcon made from the iPhone app's 1024 icon.
#   3. Embedded in the App under Watch/ ("Embed Watch Content"), versions stamped equal to the app's.
#
# Usage (repo root):
#   APP_BUNDLE=ai.coachcompass.app WATCH_DISPLAY_NAME=CoachCompass MARKETING_VERSION=1.2.3 BUILD_NUMBER=4 \
#     ruby native/apple-platforms-kit/setup/watch_setup.rb
# Optional: WATCH_TARGET (EWWatch), WATCH_BUNDLE_SUFFIX (watchkitapp), WATCH_CONFIG (ios-native/Watch/watch_config.json),
#           WATCH_CATEGORIES (ios-native/App/notification_categories.json), WATCHOS_DEPLOYMENT_TARGET (10.0).
# Idempotent; any missing anchor aborts the build loudly instead of shipping a binary without the watch.
require "fileutils"
require "json"
require "xcodeproj"

KIT = File.expand_path("..", __dir__)
ROOT = ENV.fetch("APP_ROOT", Dir.pwd)
IOS = File.join(ROOT, "ios", "App")
APP_BUNDLE = ENV.fetch("APP_BUNDLE")
DISPLAY = ENV.fetch("WATCH_DISPLAY_NAME")
MARKETING = ENV.fetch("MARKETING_VERSION")
BUILD = ENV.fetch("BUILD_NUMBER")
TARGET = ENV.fetch("WATCH_TARGET", "EWWatch")
SUFFIX = ENV.fetch("WATCH_BUNDLE_SUFFIX", "watchkitapp")
WATCH_BUNDLE = "#{APP_BUNDLE}.#{SUFFIX}"
CONFIG = File.join(ROOT, ENV.fetch("WATCH_CONFIG", "ios-native/Watch/watch_config.json"))
CATEGORIES = File.join(ROOT, ENV.fetch("WATCH_CATEGORIES", "ios-native/App/notification_categories.json"))
MIN_WATCHOS = ENV.fetch("WATCHOS_DEPLOYMENT_TARGET", "10.0")

PHONE_SOURCES = %w[EWWatchPlugin.swift EWBridgeViewController.swift].freeze
WATCH_SOURCES = %w[EWWatchApp.swift WatchStore.swift WatchViews.swift WatchSharedStore.swift].freeze
CORE_SOURCES = %w[WatchModel.swift WatchComplication.swift].freeze
# Kit 1.4.0: watch face complications, a WidgetKit extension inside the watch app. Built only when the app's
# watch_config.json has a "complications" block. Its bundle id must be registered before the build
# (scripts/appstore/ensure_watch_bundle.py) so match can make its profile.
COMP_TARGET = ENV.fetch("WATCH_COMPLICATIONS_TARGET", "EWWatchComplications")
COMP_BUNDLE = "#{WATCH_BUNDLE}.#{ENV.fetch('WATCH_COMPLICATIONS_SUFFIX', 'complications')}"
COMP_SOURCES = %w[EWComplications.swift].freeze
# The watch app hands the face its few strings through a keychain item in this shared access group.
KEYCHAIN_GROUP = "$(AppIdentifierPrefix)#{WATCH_BUNDLE}.shared"

def fail!(msg)
  abort("watch_setup: #{msg}")
end

fail!("missing #{CONFIG}") unless File.exist?(CONFIG)
config = JSON.parse(File.read(CONFIG))
fail!("watch_config schema must be 1") unless config["schema"] == 1
COMPLICATIONS = config["complications"].is_a?(Hash)
if ENV["WATCH_COMPLICATIONS"] == "1" && !COMPLICATIONS
  fail!("the registry enables complications but #{CONFIG} has no complications block")
end

def write_entitlements(path)
  Xcodeproj::Plist.write_to_path({ "keychain-access-groups" => [KEYCHAIN_GROUP] }, path)
end

# --- 1. phone side -------------------------------------------------------------
PHONE_SOURCES.each { |f| FileUtils.cp(File.join(KIT, "Phone", f), File.join(IOS, "App")) }
storyboard = File.join(IOS, "App", "Base.lproj", "Main.storyboard")
fail!("missing #{storyboard}") unless File.exist?(storyboard)
sb = File.read(storyboard)
unless sb.include?('customClass="EWBridgeViewController"')
  patched = sb.sub(/customClass="CAPBridgeViewController" customModule="Capacitor"/,
                   'customClass="EWBridgeViewController" customModule="App" customModuleProvider="target"')
  fail!("Main.storyboard CAPBridgeViewController anchor not found") if patched == sb
  File.write(storyboard, patched)
end

# --- 2. watch sources into ios/App/<TARGET> -----------------------------------
watch_dir = File.join(IOS, TARGET)
FileUtils.mkdir_p(watch_dir)
WATCH_SOURCES.each { |f| FileUtils.cp(File.join(KIT, "Watch", f), watch_dir) }
CORE_SOURCES.each { |f| FileUtils.cp(File.join(KIT, "Sources", "EWWatchCore", f), watch_dir) }
FileUtils.cp(CONFIG, File.join(watch_dir, "watch_config.json"))
resources = ["watch_config.json"]
if File.exist?(CATEGORIES)
  FileUtils.cp(CATEGORIES, File.join(watch_dir, "notification_categories.json"))
  resources << "notification_categories.json"
end

# AppIcon: watchOS takes one 1024 image; reuse the iPhone app's marketing icon (opaque, no alpha).
icon_src = Dir.glob(File.join(IOS, "App", "Assets.xcassets", "AppIcon.appiconset", "*.png")).max_by { |p| File.size(p) }
fail!("iPhone AppIcon not found (needed for the watch icon)") unless icon_src
appicon = File.join(watch_dir, "Assets.xcassets", "AppIcon.appiconset")
FileUtils.mkdir_p(appicon)
FileUtils.cp(icon_src, File.join(appicon, "AppIcon.png"))
File.write(File.join(watch_dir, "Assets.xcassets", "Contents.json"), JSON.pretty_generate({ "info" => { "author" => "xcode", "version" => 1 } }))
File.write(File.join(appicon, "Contents.json"), JSON.pretty_generate({
  "images" => [{ "filename" => "AppIcon.png", "idiom" => "universal", "platform" => "watchos", "size" => "1024x1024" }],
  "info" => { "author" => "xcode", "version" => 1 },
}))
resources << "Assets.xcassets"

# Privacy manifest: the watch app reads and writes its own UserDefaults (cached context), reason CA92.1.
privacy = {
  "NSPrivacyTracking" => false,
  "NSPrivacyTrackingDomains" => [],
  "NSPrivacyCollectedDataTypes" => [],
  "NSPrivacyAccessedAPITypes" => [{
    "NSPrivacyAccessedAPIType" => "NSPrivacyAccessedAPICategoryUserDefaults",
    "NSPrivacyAccessedAPITypeReasons" => ["CA92.1"],
  }],
}
Xcodeproj::Plist.write_to_path(privacy, File.join(watch_dir, "PrivacyInfo.xcprivacy"))
resources << "PrivacyInfo.xcprivacy"

plist = {
  "CFBundleDevelopmentRegion" => "$(DEVELOPMENT_LANGUAGE)",
  "CFBundleDisplayName" => DISPLAY,
  "CFBundleExecutable" => "$(EXECUTABLE_NAME)",
  "CFBundleIdentifier" => "$(PRODUCT_BUNDLE_IDENTIFIER)",
  "CFBundleInfoDictionaryVersion" => "6.0",
  "CFBundleName" => "$(PRODUCT_NAME)",
  "CFBundlePackageType" => "APPL",
  "CFBundleShortVersionString" => MARKETING,
  "CFBundleVersion" => BUILD,
  "WKApplication" => true,
  "WKCompanionAppBundleIdentifier" => APP_BUNDLE,
  "WKRunsIndependentlyOfCompanionApp" => false,
}
plist["EWKeychainGroup"] = KEYCHAIN_GROUP if COMPLICATIONS
Xcodeproj::Plist.write_to_path(plist, File.join(watch_dir, "Info.plist"))
write_entitlements(File.join(watch_dir, "#{TARGET}.entitlements")) if COMPLICATIONS

# --- 2b. complication extension sources into ios/App/<COMP_TARGET> ---------------
if COMPLICATIONS
  comp_dir = File.join(IOS, COMP_TARGET)
  FileUtils.mkdir_p(comp_dir)
  COMP_SOURCES.each { |f| FileUtils.cp(File.join(KIT, "Complications", f), comp_dir) }
  CORE_SOURCES.each { |f| FileUtils.cp(File.join(KIT, "Sources", "EWWatchCore", f), comp_dir) }
  FileUtils.cp(File.join(KIT, "Watch", "WatchSharedStore.swift"), comp_dir)
  FileUtils.cp(CONFIG, File.join(comp_dir, "watch_config.json"))
  Xcodeproj::Plist.write_to_path({
    "CFBundleDevelopmentRegion" => "$(DEVELOPMENT_LANGUAGE)",
    "CFBundleDisplayName" => DISPLAY,
    "CFBundleExecutable" => "$(EXECUTABLE_NAME)",
    "CFBundleIdentifier" => "$(PRODUCT_BUNDLE_IDENTIFIER)",
    "CFBundleInfoDictionaryVersion" => "6.0",
    "CFBundleName" => "$(PRODUCT_NAME)",
    "CFBundlePackageType" => "XPC!",
    "CFBundleShortVersionString" => MARKETING,
    "CFBundleVersion" => BUILD,
    "EWKeychainGroup" => KEYCHAIN_GROUP,
    "NSExtension" => { "NSExtensionPointIdentifier" => "com.apple.widgetkit-extension" },
  }, File.join(comp_dir, "Info.plist"))
  write_entitlements(File.join(comp_dir, "#{COMP_TARGET}.entitlements"))
end

# --- 3. project wiring -----------------------------------------------------------
project = Xcodeproj::Project.open(File.join(IOS, "App.xcodeproj"))
app = project.targets.find { |t| t.name == "App" } || fail!("App target not found")
app_group = project.main_group.find_subpath("App", false) || fail!("App group not found")
PHONE_SOURCES.each do |f|
  next if app_group.files.any? { |r| r.path == f }
  app.source_build_phase.add_file_reference(app_group.new_reference(f), true)
end

watch = project.targets.find { |t| t.name == TARGET }
unless watch
  watch = project.new_target(:application, TARGET, :watchos, MIN_WATCHOS, nil, :swift)
  group = project.main_group.new_group(TARGET, TARGET)
  watch.add_file_references((WATCH_SOURCES + CORE_SOURCES).map { |f| group.new_reference(f) })
  watch.add_resources(resources.map { |f| group.new_reference(f) })
  group.new_reference("Info.plist")
  app.add_dependency(watch)
  embed = app.copy_files_build_phases.find { |p| p.name == "Embed Watch Content" }
  unless embed
    embed = app.new_copy_files_build_phase("Embed Watch Content")
    embed.dst_subfolder_spec = Xcodeproj::Constants::COPY_FILES_BUILD_PHASE_DESTINATIONS[:products_directory]
    embed.dst_path = "$(CONTENTS_FOLDER_PATH)/Watch"
    app.build_phases.move(embed, app.build_phases.index(app.resources_build_phase) + 1)
  end
  embed.add_file_reference(watch.product_reference, true).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
end
%w[UserNotifications WatchConnectivity].each do |fw|
  existing = watch.frameworks_build_phase.files_references.compact.map(&:path).compact
  watch.add_system_framework(fw) unless existing.any? { |p| p.end_with?("#{fw}.framework") }
end
watch.build_configurations.each do |c|
  s = c.build_settings
  s["PRODUCT_BUNDLE_IDENTIFIER"] = WATCH_BUNDLE
  s["PRODUCT_NAME"] = "$(TARGET_NAME)"
  s["INFOPLIST_FILE"] = "#{TARGET}/Info.plist"
  s["GENERATE_INFOPLIST_FILE"] = "NO"
  s["SDKROOT"] = "watchos"
  s["SUPPORTED_PLATFORMS"] = "watchos watchsimulator"
  s["TARGETED_DEVICE_FAMILY"] = "4"
  s["WATCHOS_DEPLOYMENT_TARGET"] = MIN_WATCHOS
  s["SWIFT_VERSION"] = "5.0"
  s["ASSETCATALOG_COMPILER_APPICON_NAME"] = "AppIcon"
  s["SKIP_INSTALL"] = "YES"
  s["MARKETING_VERSION"] = MARKETING
  s["CURRENT_PROJECT_VERSION"] = BUILD
  s["VERSIONING_SYSTEM"] = "apple-generic"
  s["CODE_SIGN_STYLE"] = "Manual"
  s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks"]
  s["CODE_SIGN_ENTITLEMENTS"] = "#{TARGET}/#{TARGET}.entitlements" if COMPLICATIONS
end

# --- 4. complication extension target, embedded in the watch app under PlugIns ---
if COMPLICATIONS
  comp_sources = COMP_SOURCES + CORE_SOURCES + %w[WatchSharedStore.swift]
  ext = project.targets.find { |t| t.name == COMP_TARGET }
  unless ext
    ext = project.new_target(:app_extension, COMP_TARGET, :watchos, MIN_WATCHOS, nil, :swift)
    comp_group = project.main_group.new_group(COMP_TARGET, COMP_TARGET)
    ext.add_file_references(comp_sources.map { |f| comp_group.new_reference(f) })
    ext.add_resources([comp_group.new_reference("watch_config.json")])
    comp_group.new_reference("Info.plist")
    comp_group.new_reference("#{COMP_TARGET}.entitlements")
    watch.add_dependency(ext)
    plugins = watch.new_copy_files_build_phase("Embed Foundation Extensions")
    plugins.dst_subfolder_spec = Xcodeproj::Constants::COPY_FILES_BUILD_PHASE_DESTINATIONS[:plug_ins]
    plugins.dst_path = ""
    plugins.add_file_reference(ext.product_reference, true).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
  end
  %w[WidgetKit SwiftUI].each do |fw|
    existing = ext.frameworks_build_phase.files_references.compact.map(&:path).compact
    ext.add_system_framework(fw) unless existing.any? { |p| p.end_with?("#{fw}.framework") }
  end
  ext.build_configurations.each do |c|
    s = c.build_settings
    s["PRODUCT_BUNDLE_IDENTIFIER"] = COMP_BUNDLE
    s["PRODUCT_NAME"] = "$(TARGET_NAME)"
    s["INFOPLIST_FILE"] = "#{COMP_TARGET}/Info.plist"
    s["GENERATE_INFOPLIST_FILE"] = "NO"
    s["SDKROOT"] = "watchos"
    s["SUPPORTED_PLATFORMS"] = "watchos watchsimulator"
    s["TARGETED_DEVICE_FAMILY"] = "4"
    s["WATCHOS_DEPLOYMENT_TARGET"] = MIN_WATCHOS
    s["SWIFT_VERSION"] = "5.0"
    s["SKIP_INSTALL"] = "YES"
    s["APPLICATION_EXTENSION_API_ONLY"] = "YES"
    s["MARKETING_VERSION"] = MARKETING
    s["CURRENT_PROJECT_VERSION"] = BUILD
    s["VERSIONING_SYSTEM"] = "apple-generic"
    s["CODE_SIGN_STYLE"] = "Manual"
    s["CODE_SIGN_ENTITLEMENTS"] = "#{COMP_TARGET}/#{COMP_TARGET}.entitlements"
    s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
  end
  embedded = watch.copy_files_build_phases.any? { |p| p.files_references.include?(ext.product_reference) }
  fail!("#{COMP_TARGET} is not embedded in #{TARGET}") unless embedded
end
project.save

missing = resources.reject { |f| watch.resources_build_phase.files_references.any? { |r| r && r.path == f } }
fail!("not in the #{TARGET} resources phase: #{missing.join(', ')}") unless missing.empty?
puts "watch_setup: #{TARGET} (#{WATCH_BUNDLE}) embedded, #{config.fetch('actions', []).size} actions, " \
     "storyboard -> EWBridgeViewController, version #{MARKETING} (#{BUILD}), kit #{File.read(File.join(KIT, 'KIT_VERSION')).strip}"
puts "watch_setup: complications #{COMP_TARGET} (#{COMP_BUNDLE}) embedded in #{TARGET}" if COMPLICATIONS
