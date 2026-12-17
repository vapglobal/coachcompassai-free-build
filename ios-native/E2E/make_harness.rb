# Generates ios-native/E2E/build/E2E.xcodeproj: an empty host app + a UI test bundle that drives
# SpringBoard (ios-native/E2E/LongPressCardUITests.swift). Used only by .github/workflows/ios-push-e2e.yml.
require "fileutils"
require "xcodeproj"

dir = File.expand_path(__dir__)
out = File.join(dir, "build")
FileUtils.mkdir_p(out)
%w[E2EHostApp.swift LongPressCardUITests.swift].each { |f| FileUtils.cp(File.join(dir, f), out) }
path = File.join(out, "E2E.xcodeproj")
FileUtils.rm_rf(path)
project = Xcodeproj::Project.new(path)
host = project.new_target(:application, "E2EHost", :ios, "16.0", nil, :swift)
tests = project.new_target(:ui_test_bundle, "E2EUITests", :ios, "16.0", nil, :swift)
host.add_file_references([project.main_group.new_reference("E2EHostApp.swift")])
tests.add_file_references([project.main_group.new_reference("LongPressCardUITests.swift")])
tests.add_dependency(host)
[[host, "ai.coachcompass.e2e.host"], [tests, "ai.coachcompass.e2e.uitests"]].each do |target, id|
  target.build_configurations.each do |c|
    s = c.build_settings
    s["PRODUCT_BUNDLE_IDENTIFIER"] = id
    s["PRODUCT_NAME"] = "$(TARGET_NAME)"
    s["GENERATE_INFOPLIST_FILE"] = "YES"
    s["SWIFT_VERSION"] = "5.0"
    s["CODE_SIGN_IDENTITY"] = "-"
    s["CODE_SIGN_STYLE"] = "Manual"
    s["TARGETED_DEVICE_FAMILY"] = "1"
  end
end
tests.build_configurations.each do |c|
  c.build_settings["TEST_TARGET_NAME"] = "E2EHost"
  c.build_settings["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@loader_path/Frameworks"]
end
host.build_configurations.each { |c| c.build_settings["INFOPLIST_KEY_UILaunchScreen_Generation"] = "YES" }
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(host)
scheme.add_test_target(tests)
scheme.set_launch_target(host)
scheme.save_as(path, "E2E", true)
puts "make_harness: #{path}"
