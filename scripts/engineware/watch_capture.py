"""Capture the real, pinned native Watch app on a fresh paired macOS simulator.

No rendering fallback, sample contexts, image resizing, uploads, or Apple writes.
The capture manifest is provenance; each actual PNG still requires visual review.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import struct
import subprocess
import sys
import time
import uuid

ACCEPTED = {(416, 496): "APP_WATCH_SERIES_10", (396, 484): "APP_WATCH_SERIES_7",
            (410, 502): "APP_WATCH_ULTRA", (368, 448): "APP_WATCH_SERIES_4"}
VISION_READER = '''import Foundation
import Vision
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
let handler = VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1]), options: [:])
try handler.perform([request])
let lines = request.results?.compactMap { $0.topCandidates(1).first?.string } ?? []
try JSONSerialization.data(withJSONObject: lines).write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
'''
WATCH_CONSENT_TEST = '''import XCTest
final class WatchCaptureConsentTests: XCTestCase {
    func testDismissRealNotificationPrompt() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: @@BUNDLE@@)
        addUIInterruptionMonitor(withDescription: "Notification permission") { alert in
            for title in ["Allow", "Don’t Allow", "Don't Allow"] {
                let button = alert.buttons[title]
                if button.exists { button.tap(); return true }
            }
            return false
        }
        app.launch()
        let carousel = XCUIApplication(bundleIdentifier: "com.apple.Carousel")
        for title in ["Allow", "Don’t Allow", "Don't Allow"] {
            let button = carousel.buttons[title]
            if button.waitForExistence(timeout: 2) { button.tap(); return }
        }
        app.tap()
    }
}
'''
WATCH_TEST_PROJECT = '''require "xcodeproj"
require "fileutils"
project_path, target_name, bundle, source = ARGV
project = Xcodeproj::Project.open(project_path)
watch = project.targets.find { |target| target.name == target_name } or abort("Watch target missing")
folder = File.join(File.dirname(project_path), "EWWatchCaptureUITests")
FileUtils.mkdir_p(folder)
File.write(File.join(folder, "WatchCaptureConsentTests.swift"), File.read(source))
tests = project.new_target(:ui_test_bundle, "EWWatchCaptureUITests", :watchos, "10.0", nil, :swift)
group = project.main_group.new_group("EWWatchCaptureUITests", "EWWatchCaptureUITests")
tests.add_file_references([group.new_reference("WatchCaptureConsentTests.swift")])
tests.add_dependency(watch)
tests.build_configurations.each do |configuration|
  settings = configuration.build_settings
  settings["PRODUCT_BUNDLE_IDENTIFIER"] = bundle + ".capturetests"
  settings["PRODUCT_NAME"] = "$(TARGET_NAME)"
  settings["GENERATE_INFOPLIST_FILE"] = "YES"
  settings["SWIFT_VERSION"] = "5.0"
  settings["SDKROOT"] = "watchos"
  settings["SUPPORTED_PLATFORMS"] = "watchos watchsimulator"
  settings["TARGETED_DEVICE_FAMILY"] = "4"
  settings["CODE_SIGN_IDENTITY"] = "-"
  settings["CODE_SIGN_STYLE"] = "Manual"
  settings["TEST_TARGET_NAME"] = target_name
  settings["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@loader_path/Frameworks"]
end
project.save
scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(watch)
scheme.add_test_target(tests)
scheme.set_launch_target(watch)
scheme.test_action.build_configuration = "Release"
scheme.launch_action.build_configuration = "Release"
scheme.save_as(project_path, "EWWatchCapture", true)
'''


def run(args, *, cwd=None, env=None, timeout=900):
    completed = subprocess.run(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, text=True, timeout=timeout)
    if completed.returncode:
        print(completed.stdout[-12000:], file=sys.stderr)
        raise RuntimeError("Native capture command failed: " + str(args[0]))
    return completed.stdout.strip()


def choose_devices(catalog):
    runtimes = [r for r in catalog["runtimes"] if r.get("isAvailable")]
    def version(value):
        return tuple(int(part) for part in value.get("version", "0").split(".") if part.isdigit())
    phones = sorted([r for r in runtimes if ".iOS-" in r["identifier"]], key=version, reverse=True)
    watches = sorted([r for r in runtimes if ".watchOS-" in r["identifier"]], key=version, reverse=True)
    if not phones or not watches:
        raise RuntimeError("A real iOS and watchOS Simulator runtime must be installed")
    types = catalog["devicetypes"]
    phone = next((t for t in reversed(types) if t["name"].startswith("iPhone") and "Pro" in t["name"]), None)
    watch = next((t for t in reversed(types) if t["name"].startswith("Apple Watch") and "46mm" in t["name"]), None)
    watch = watch or next((t for t in reversed(types) if t["name"].startswith("Apple Watch") and "45mm" in t["name"]), None)
    if not phone or not watch:
        raise RuntimeError("No supported native phone/watch simulator device type exists")
    return phone, phones[0], watch, watches[0]


def png_info(path):
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n" or len(data) < 24:
        raise RuntimeError("Simulator did not return a PNG")
    size = struct.unpack(">II", data[16:24])
    if size not in ACCEPTED:
        raise RuntimeError("Unsupported Watch screenshot pixel size; resizing is forbidden")
    return {"file": path.name, "width": size[0], "height": size[1],
            "display_type": ACCEPTED[size], "sha256": hashlib.sha256(data).hexdigest(),
            "md5": hashlib.md5(data).hexdigest()}


def validate_visible_ui(lines, config):
    compact = re.sub(r"[^a-z0-9]", "", " ".join(lines).casefold())
    if "notifications" in compact and ("wouldliketosend" in compact or "notificationsmayinclude" in compact):
        raise RuntimeError("The real notification permission prompt is still visible; frame rejected")
    expected = [config.get("title", ""), *(m.get("label", "") for m in config.get("modules", []))]
    if not any(re.sub(r"[^a-z0-9]", "", name.casefold()) in compact for name in expected if name):
        raise RuntimeError("The captured frame does not visibly identify the app or a configured module")


def dismiss_native_prompt(root, output, args, watch, environment):
    # Extend the existing Xcodeproj/XCTest UI-controller pattern to watchOS.
    # This clicks the real system control; product source and pixels are untouched.
    test = output / "WatchCaptureConsentTests.swift"
    test.write_text(WATCH_CONSENT_TEST.replace("@@BUNDLE@@", json.dumps(args.app_bundle + "." + args.watch_suffix)))
    project = output / "make_watch_test.rb"
    project.write_text(WATCH_TEST_PROJECT)
    run(["ruby", str(project), str(root / "ios/App/App.xcodeproj"), args.watch_target,
         args.app_bundle + "." + args.watch_suffix, str(test)], cwd=root)
    controller_log = run(["xcodebuild", "test", "-project", "ios/App/App.xcodeproj", "-scheme", "EWWatchCapture",
         "-configuration", "Release",
         "-destination", "id=" + watch, "-derivedDataPath", str(output / "derived"),
         "-resultBundlePath", str(output / "watch-controller.xcresult"), "CODE_SIGN_IDENTITY=-",
         "CODE_SIGN_STYLE=Manual", "DEVELOPMENT_TEAM=", "PROVISIONING_PROFILE_SPECIFIER="],
        cwd=root, env=environment, timeout=480)
    (output / "native-controller.log").write_text(controller_log)


def capture(args):
    if sys.platform != "darwin":
        raise RuntimeError("Actual Watch capture requires macOS and Xcode; no substitute is produced")
    root = args.app_root.resolve()
    source = run(["git", "rev-parse", "HEAD"], cwd=root)
    if not re.fullmatch(r"[0-9a-f]{40}", args.source_sha) or source != args.source_sha:
        raise RuntimeError("The checked-out product source does not match the pinned SHA")
    dirty = run(["git", "status", "--porcelain", "--untracked-files=no", "--", "src", "native", "ios-native", "assets", "public", "package.json"], cwd=root)
    if dirty:
        raise RuntimeError("Product source changed before native capture")
    output = args.out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    config_path = root / args.watch_config
    config = json.loads(config_path.read_text())
    kit = root / args.watch_vendor
    environment = {**os.environ, "APP_ROOT": str(root), "APP_BUNDLE": args.app_bundle,
                   "WATCH_DISPLAY_NAME": args.display_name, "WATCH_TARGET": args.watch_target,
                   "WATCH_BUNDLE_SUFFIX": args.watch_suffix, "WATCH_CONFIG": args.watch_config,
                   "MARKETING_VERSION": json.loads((root / "package.json").read_text())["version"],
                   "BUILD_NUMBER": "1", "WATCH_COMPLICATIONS": "1" if config.get("complications") else "0"}
    run(["ruby", str(kit / "setup/watch_setup.rb")], cwd=root, env=environment)
    catalog = json.loads(run(["xcrun", "simctl", "list", "--json"]))
    phone_type, phone_runtime, watch_type, watch_runtime = choose_devices(catalog)
    marker = "EWCapture-" + uuid.uuid4().hex[:8]
    phone = watch = None
    try:
        phone = run(["xcrun", "simctl", "create", marker + "-phone", phone_type["identifier"], phone_runtime["identifier"]])
        watch = run(["xcrun", "simctl", "create", marker + "-watch", watch_type["identifier"], watch_runtime["identifier"]])
        run(["xcrun", "simctl", "pair", watch, phone])
        for device in (phone, watch):
            run(["xcrun", "simctl", "boot", device])
            run(["xcrun", "simctl", "bootstatus", device, "-b"], timeout=480)
        command = ["xcodebuild", "-project", "ios/App/App.xcodeproj", "-scheme", "App",
                   "-configuration", "Release", "-sdk", "iphonesimulator", "-destination", "id=" + phone,
                   "-derivedDataPath", str(output / "derived"), "CODE_SIGN_IDENTITY=-", "CODE_SIGN_STYLE=Manual",
                   "DEVELOPMENT_TEAM=", "PROVISIONING_PROFILE_SPECIFIER=", "build"]
        build_log = run(command, cwd=root, env=environment, timeout=1800)
        (output / "native-build.log").write_text(build_log)
        app = next((output / "derived/Build/Products").glob("*/App.app"), None)
        if app is None:
            raise RuntimeError("The real companion App.app was not built")
        watch_app = app / "Watch" / (args.watch_target + ".app")
        if not watch_app.is_dir():
            raise RuntimeError("The real native Watch app is absent from its companion bundle")
        with (watch_app / "Info.plist").open("rb") as stream:
            info = plistlib.load(stream)
        watch_bundle = args.app_bundle + "." + args.watch_suffix
        if info.get("CFBundleIdentifier") != watch_bundle:
            raise RuntimeError("The built Watch bundle does not match the registry")
        run(["xcrun", "simctl", "install", phone, str(app)])
        run(["xcrun", "simctl", "install", watch, str(watch_app)])
        # Same simulator permission rail as the existing native push e2e job.
        run(["applesimutils", "--byId", phone, "--bundle", args.app_bundle, "--setPermissions", "notifications=YES"], timeout=180)
        run(["applesimutils", "--byId", watch, "--bundle", watch_bundle, "--setPermissions", "notifications=YES"], timeout=180)
        run(["xcrun", "simctl", "launch", phone, args.app_bundle])
        time.sleep(10)
        run(["applesimutils", "--byId", watch, "--bundle", watch_bundle, "--setPermissions", "notifications=YES"], timeout=180)
        run(["xcrun", "simctl", "launch", watch, watch_bundle])
        time.sleep(5)
        frames = output / "screenshots"
        frames.mkdir(exist_ok=True)
        image_path = frames / "01-watch-modules.png"
        run(["xcrun", "simctl", "io", watch, "screenshot", str(image_path)])
        shots = [png_info(image_path)]
        reader = output / "verify_visible_frame.swift"
        reader.write_text(VISION_READER)
        ocr_path = output / "visible_text.json"
        run(["swift", str(reader), str(image_path), str(ocr_path)], timeout=180)
        lines = json.loads(ocr_path.read_text())
        controller_used = False
        try:
            validate_visible_ui(lines, config)
        except RuntimeError as error:
            if "permission prompt" not in str(error):
                raise
            dismiss_native_prompt(root, output, args, watch, environment)
            controller_used = True
            run(["xcrun", "simctl", "launch", watch, watch_bundle])
            time.sleep(3)
            run(["xcrun", "simctl", "io", watch, "screenshot", str(image_path)])
            shots = [png_info(image_path)]
            run(["swift", str(reader), str(image_path), str(ocr_path)], timeout=180)
            lines = json.loads(ocr_path.read_text())
            validate_visible_ui(lines, config)
        evidence = {"schema_version": 1, "generator": "mycdb.appstore.watch_capture",
                    "capture_method": "xcrun simctl io screenshot of the actual installed Watch app",
                    "product_source_sha": source, "workflow_source_sha": os.getenv("GITHUB_SHA"),
                    "capture_tool_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                    "native_ui_controller": "watchOS XCTest" if controller_used else "paired simulator permission setup",
                    "watch_bundle": watch_bundle, "device": watch_type["name"], "runtime": watch_runtime["identifier"],
                    "kit_version": (kit / "KIT_VERSION").read_text().strip(),
                    "watch_config_sha256": hashlib.sha256(config_path.read_bytes()).hexdigest(),
                    "watch_accent": config.get("accent"), "brand_manifest_sha256": hashlib.sha256((root / "brand-icons.manifest.json").read_bytes()).hexdigest(),
                    "screenshots": shots, "visual_review_required": True,
                    "not_proven": ["physical-device execution", "phone connectivity", "live game actions", "Apple upload"]}
        (output / "manifest.json").write_text(json.dumps(evidence, indent=2) + "\n")
        print(json.dumps(evidence, indent=2))
        return evidence
    finally:
        # Only the two fresh devices created by this capture are removed.
        for device in (watch, phone):
            if device and re.fullmatch(r"[A-Fa-f0-9-]{36}", device):
                subprocess.run(["xcrun", "simctl", "shutdown", device], capture_output=True)
                subprocess.run(["xcrun", "simctl", "delete", device], capture_output=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app-root", type=Path, required=True)
    parser.add_argument("--source-sha", required=True)
    parser.add_argument("--app-bundle", required=True)
    parser.add_argument("--display-name", required=True)
    parser.add_argument("--watch-target", default="EWWatch")
    parser.add_argument("--watch-suffix", default="watchkitapp")
    parser.add_argument("--watch-vendor", default="native/apple-platforms-kit")
    parser.add_argument("--watch-config", default="ios-native/Watch/watch_config.json")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        capture(args)
        return 0
    except Exception as error:
        print("Native Watch capture failed: " + str(error), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
