"""Read-only macOS source/history secret scan and actual App Store metadata precheck."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-sha", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.source_sha):
        raise ValueError("exact_source_sha_required")
    if subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() != args.source_sha:
        raise ValueError("checkout_source_mismatch")
    if json.loads(Path("package.json").read_text())["version"] != args.version:
        raise ValueError("marketing_version_mismatch")
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    result = {"schema_version": 1, "generator": "mycdb.appstore.native_preflight", "source_sha": args.source_sha,
              "marketing_version": args.version, "bundle_id": args.bundle, "workflow_source_sha": os.environ.get("WORKFLOW_SOURCE_SHA"),
              "workflow_run_id": os.environ.get("GITHUB_RUN_ID"), "repository": os.environ.get("GITHUB_REPOSITORY"),
              "observed_at": datetime.now(timezone.utc).isoformat(), "checks": {}, "ipa_readback": False,
              "not_proven": ["original signed IPA secret scan", "physical device execution", "App Review approval"]}
    for mode in ("dir", "git"):
        report = output / f"gitleaks-{mode}.json"
        command = ["gitleaks", mode, ".", "--redact=100", "--no-banner", "--report-format=json", f"--report-path={report}"]
        if mode == "git":
            command.append(f"--log-opts={args.source_sha}")
        done = subprocess.run(command, capture_output=True, timeout=600)
        # Preserve only redacted tool report, never raw console output.
        result["checks"][f"gitleaks_{mode}"] = {"exit_code": done.returncode, "passed": done.returncode == 0,
            "report_sha256": hashlib.sha256(report.read_bytes()).hexdigest() if report.exists() else None,
            "scope": "checked_out_source" if mode == "dir" else "history_reachable_from_selected_source"}
    result["gitleaks_version"] = subprocess.check_output(["gitleaks", "version"], text=True).strip()
    private = Path(os.environ["RUNNER_TEMP"]) / "native-precheck"
    private.mkdir(mode=0o700, exist_ok=True)
    key = private / "key.json"
    import base64
    key.write_text(json.dumps({"key_id": os.environ["ASC_KEY_ID"], "issuer_id": os.environ["ASC_ISSUER_ID"],
                               "key": base64.b64decode(os.environ["ASC_PRIVATE_KEY_B64"]).decode(), "in_house": False}))
    key.chmod(0o600)
    lane_dir = private / "fastlane"
    lane_dir.mkdir(mode=0o700, exist_ok=True)
    fastfile = lane_dir / "Fastfile"
    fastfile.write_text('lane :metadata do\n passed = precheck(api_key_path: ENV.fetch("PRECHECK_KEY"), app_identifier: ENV.fetch("PRECHECK_BUNDLE"), default_rule_level: :error, use_live: false, include_in_app_purchases: false)\n UI.user_error!("Metadata precheck failed") unless passed\nend\n')
    env = dict(os.environ, PRECHECK_KEY=str(key), PRECHECK_BUNDLE=args.bundle, FASTLANE_SKIP_UPDATE_CHECK="1", FASTLANE_HIDE_CHANGELOG="1")
    try:
        done = subprocess.run(["fastlane", "metadata"], cwd=private, env=env, capture_output=True, timeout=600)
        result["checks"]["fastlane_precheck"] = {"exit_code": done.returncode, "passed": done.returncode == 0,
            "scope": "App Store Connect editable metadata", "include_in_app_purchases": False,
            "log_sha256": hashlib.sha256(done.stdout + done.stderr).hexdigest()}
        # Logs contain public metadata, but redact credentials defensively before artifact retention.
        log = (done.stdout + done.stderr).decode(errors="replace")
        for value in (os.environ["ASC_KEY_ID"], os.environ["ASC_ISSUER_ID"], os.environ["ASC_PRIVATE_KEY_B64"],
                      base64.b64decode(os.environ["ASC_PRIVATE_KEY_B64"]).decode()):
            log = log.replace(value, "[REDACTED]")
        log = re.sub(r"eyJ[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+", "[REDACTED]", log)
        (output / "precheck.log").write_text(log)
    finally:
        key.unlink(missing_ok=True)
    (output / "receipt.json").write_text(json.dumps(result, indent=2) + "\n")
    return 0 if all(c["passed"] for c in result["checks"].values()) else 1


if __name__ == "__main__":
    sys.exit(main())
