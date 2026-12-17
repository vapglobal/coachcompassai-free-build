"""Generated shared Maestro producer. Simulator evidence is never a signed-device receipt."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from datetime import datetime, timezone
import xml.etree.ElementTree as ET


def sha(data):
    return hashlib.sha256(data).hexdigest()


def stamp():
    return datetime.now(timezone.utc).isoformat()


def redact(value):
    value = str(value)
    for name in ("MAESTRO_QA_EMAIL", "MAESTRO_QA_PASSWORD"):
        secret = os.getenv(name)
        if secret:
            value = value.replace(secret, "[redacted]")
    return re.sub(r"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+", "[redacted-token]", value)


def junit(data):
    root = ET.fromstring(data)
    cases = list(root.iter("testcase"))
    if not cases or any(list(c.iter(tag)) for c in cases for tag in ("failure", "error", "skipped")):
        return {"tests": len(cases), "passed": False}
    return {"tests": len(cases), "passed": True}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("contract", "flows", "source-sha", "version", "build-number", "store-build-id", "release-attempt-id", "candidate-binding-digest", "output"):
        parser.add_argument("--" + name, required=True)
    a = parser.parse_args(argv)
    out = Path(a.output)
    out.mkdir(parents=True, exist_ok=True)
    contract_bytes = Path(a.contract).read_bytes()
    contract = json.loads(contract_bytes)
    receipt = {"schema": "ew.native-ui/1", "generator": "mycdb.appstore.native_flow_rail", "app_slug": contract["app_slug"],
        "bundle_id": contract["bundle_id"], "source_sha": a.source_sha, "marketing_version": a.version,
        "build_number": a.build_number, "store_build_id": a.store_build_id,
        "release_attempt_id": a.release_attempt_id, "candidate_binding_digest": a.candidate_binding_digest,
        "repository": os.getenv("GITHUB_REPOSITORY", ""), "workflow_run_id": os.getenv("GITHUB_RUN_ID", ""),
        "workflow_source_sha": os.getenv("WORKFLOW_SOURCE_SHA", ""), "started_at": stamp(),
        "scope": "ios_simulator_source_rebuild", "signed_candidate_tested": False, "physical_device_tested": False,
        "sandbox_purchase_tested": False, "local_storekit_configuration_tested": False,
        "driver_sha256": sha(Path(__file__).read_bytes()), "contract_sha256": sha(contract_bytes),
        "commands": [], "flows": [], "files": {}, "status": "blocked", "code": "native_ui.not_started"}
    private = Path(tempfile.mkdtemp(prefix="native-ui-private-"))

    def run(command, *, required=True, timeout=1200):
        number = len(receipt["commands"]) + 1
        start = stamp()
        try:
            p = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout, check=False)
            raw, code = p.stdout or b"", p.returncode
        except (OSError, subprocess.TimeoutExpired) as exc:
            raw, code = type(exc).__name__.encode(), 124 if isinstance(exc, subprocess.TimeoutExpired) else 127
        filename = "command-%03d.log" % number
        data = redact(raw.decode("utf-8", errors="replace")).encode()
        (out / filename).write_bytes(data)
        receipt["files"][filename] = sha(data)
        receipt["commands"].append({"argv": command, "exit_code": code, "started_at": start,
                                    "finished_at": stamp(), "log_file": filename, "log_sha256": sha(data)})
        if required and code:
            raise RuntimeError("native_ui.command_failed")
        return code, raw

    try:
        if platform.system() != "Darwin":
            raise RuntimeError("native_ui.macos_required")
        if not re.fullmatch(r"[0-9a-f]{40}", a.source_sha) or not a.build_number.isdigit():
            raise RuntimeError("native_ui.binding_invalid")
        if str(uuid.UUID(a.release_attempt_id)) != a.release_attempt_id or not re.fullmatch(r"[0-9a-f]{64}", a.candidate_binding_digest):
            raise RuntimeError("native_ui.attempt_binding_invalid")
        _, head = run(["git", "rev-parse", "HEAD"])
        if head.decode().strip() != a.source_sha or json.loads(Path("package.json").read_text())["version"] != a.version:
            raise RuntimeError("native_ui.source_or_version_mismatch")
        _, maestro_version = run(["maestro", "--version"])
        receipt["maestro_version"] = maestro_version.decode(errors="replace").strip()
        if not re.search(r"(?<![0-9])" + re.escape(contract["maestro_version"]) + r"(?![0-9])", receipt["maestro_version"]):
            raise RuntimeError("native_ui.maestro_version_mismatch")
        _, xcode_version = run(["xcodebuild", "-version"])
        receipt["xcode_version"] = xcode_version.decode(errors="replace").strip()
        run(["npm", "ci", "--no-audit", "--no-fund"])
        run(["npm", "run", "build"])
        films = (Path.cwd() / "dist/films").resolve()
        if films.is_dir() and films.parent != (Path.cwd() / "dist").resolve():
            raise RuntimeError("native_ui.web_asset_exclusion_invalid")
        if films.is_dir() and films.parent == (Path.cwd() / "dist").resolve():
            # Match the shipping rail's existing web-only marketing-film exclusion.
            shutil.rmtree(films)
        if not Path("ios/App/App.xcodeproj").exists():
            run(["npx", "cap", "add", "ios"])
        run(["npx", "cap", "sync", "ios"])
        for script in ("scripts/stamp-ios-push.mjs", "scripts/stamp-ios-files.mjs"):
            if Path(script).is_file():
                run(["node", script])
        import plistlib
        info_path = Path("ios/App/App/Info.plist")
        configuration = plistlib.loads(info_path.read_bytes())
        types = configuration.get("CFBundleURLTypes") or []
        if not any(contract["bundle_id"] in item.get("CFBundleURLSchemes", []) for item in types):
            types.append({"CFBundleURLName": contract["bundle_id"], "CFBundleURLSchemes": [contract["bundle_id"]]})
        configuration["CFBundleURLTypes"] = types
        configuration["CFBundleShortVersionString"] = a.version
        configuration["CFBundleVersion"] = a.build_number
        info_path.write_bytes(plistlib.dumps(configuration))
        receipt["native_project_stamps"] = {"version": a.version, "build_number": a.build_number,
            "callback_scheme": contract["bundle_id"], "web_only_films_excluded": True}
        if Path("fastlane/ios_push_setup.rb").is_file():
            os.environ.update(MARKETING_VERSION=a.version, BUILD_NUMBER=a.build_number)
            run(["gem", "install", "xcodeproj", "--no-document"])
            run(["ruby", "fastlane/ios_push_setup.rb"])
        _, devices = run(["xcrun", "simctl", "list", "devices", "available", "-j"])
        choices = [(runtime, d) for runtime, group in json.loads(devices)["devices"].items()
                   if ".iOS-" in runtime for d in group if d.get("isAvailable") and d["name"].startswith("iPhone")]
        if not choices:
            raise RuntimeError("native_ui.simulator_unavailable")
        runtime, device = sorted(choices, key=lambda pair: (pair[0], pair[1]["name"]))[-1]
        receipt["device"] = {"udid": device["udid"], "name": device["name"], "os_runtime": runtime, "physical": False}
        if device["state"] != "Booted":
            run(["xcrun", "simctl", "boot", device["udid"]])
        run(["xcrun", "simctl", "bootstatus", device["udid"], "-b"])
        derived = private / "derived"
        run(["xcodebuild", "-project", "ios/App/App.xcodeproj", "-scheme", "App", "-configuration", "Release",
             "-sdk", "iphonesimulator", "-destination", "id=" + device["udid"], "-derivedDataPath", str(derived),
             "CODE_SIGNING_ALLOWED=NO", "CURRENT_PROJECT_VERSION=" + a.build_number, "MARKETING_VERSION=" + a.version,
             "build"], timeout=1800)
        app = derived / "Build/Products/Release-iphonesimulator/App.app"
        if not app.is_dir():
            raise RuntimeError("native_ui.app_missing")
        info = plistlib.loads((app / "Info.plist").read_bytes())
        if (info.get("CFBundleIdentifier") != contract["bundle_id"] or info.get("CFBundleShortVersionString") != a.version
                or str(info.get("CFBundleVersion")) != a.build_number):
            raise RuntimeError("native_ui.bundle_identity_mismatch")
        receipt["simulator_app_sha256"] = sha(b"".join(
            p.relative_to(app).as_posix().encode() + bytes.fromhex(sha(p.read_bytes())) for p in sorted(app.rglob("*")) if p.is_file()))
        run(["xcrun", "simctl", "install", device["udid"], str(app)])
        for flow in contract["flows"]:
            result = {"id": flow["id"], "capabilities": flow["capabilities"], "scenario": flow["scenario"],
                "complete_capability_proof": flow["complete_capability_proof"], "scope": receipt["scope"], "status": "blocked"}
            receipt["flows"].append(result)
            if flow.get("credentials") and not all(os.getenv(k) for k in ("MAESTRO_QA_EMAIL", "MAESTRO_QA_PASSWORD")):
                result["code"] = "native_ui.qa_credentials_missing"
                continue
            flow_path = Path(a.flows) / (flow["id"] + ".yaml")
            if sha(flow_path.read_bytes()) != flow["sha256"]:
                raise RuntimeError("native_ui.flow_bytes_mismatch")
            raw_report = private / (flow["id"] + ".xml")
            screenshot_name = flow["id"] + "-auth-entry.png"
            os.environ["MAESTRO_SAFE_SCREENSHOT"] = str(out / screenshot_name[:-4])
            cmd = ["maestro", "--device", device["udid"], "test", "--format", "junit", "--output", str(raw_report),
                   "--debug-output", str(private / flow["id"]), str(flow_path)]
            code, _ = run(cmd, required=False, timeout=600)
            result["command_index"] = len(receipt["commands"]) - 1
            result["flow_sha256"] = flow["sha256"]
            try:
                counts = junit(raw_report.read_bytes())
            except (OSError, ET.ParseError):
                counts = {"tests": 0, "passed": False}
            # Retain only a safe result-only JUnit file. Private debug screenshots,
            # UI hierarchy and raw auth-bearing reports never enter the artifact.
            safe_report = ET.Element("testsuite", tests=str(counts["tests"]), failures="0" if counts["passed"] else "1")
            case = ET.SubElement(safe_report, "testcase", name=flow["id"])
            if code or not counts["passed"]:
                ET.SubElement(case, "failure", message="native_ui.maestro_failed")
            report_name = flow["id"] + ".xml"
            report_bytes = ET.tostring(safe_report)
            (out / report_name).write_bytes(report_bytes)
            receipt["files"][report_name] = sha(report_bytes)
            result.update(junit_file=report_name, junit_sha256=sha(report_bytes), actual_test_count=counts["tests"],
                          observed_at=receipt["commands"][-1]["finished_at"],
                          exit_code=code, status="pass" if code == 0 and counts["passed"] else "fail")
            screenshot = out / screenshot_name
            if screenshot.is_file() and screenshot.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"):
                picture_sha = sha(screenshot.read_bytes())
                receipt["files"][screenshot_name] = picture_sha
                result.update(auth_entry_screenshot_file=screenshot_name, auth_entry_screenshot_sha256=picture_sha)
            else:
                result.update(status="fail", code="native_ui.auth_entry_screenshot_missing")
        receipt["status"] = "pass" if receipt["flows"] and all(f["status"] == "pass" for f in receipt["flows"]) else "blocked"
        receipt["code"] = "native_ui.executed" if receipt["status"] == "pass" else "native_ui.flows_incomplete"
    except Exception as exc:
        receipt["code"] = str(exc) if isinstance(exc, RuntimeError) and str(exc).startswith("native_ui.") else "native_ui.producer_failed"
    finally:
        receipt["finished_at"] = stamp()
        receipt["screenshots_retained"] = any(name.endswith(".png") for name in receipt["files"])
        receipt["screenshot_scope"] = "signed_out_auth_entry_before_any_credentials"
        receipt["not_proven"] = ["physical device", "original signed TestFlight binary", "completed interactive OAuth", "sandbox purchase", "subscription lifecycle"]
        (out / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
    return 0 if receipt["status"] == "pass" else 2


if __name__ == "__main__":
    sys.exit(main())
