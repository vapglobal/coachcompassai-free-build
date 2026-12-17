"""CI-only: inspect the existing signed IPA; never build, sign or upload anything."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import re
import zipfile


def inspect_archive(ipa):
    ipa = Path(ipa)
    with zipfile.ZipFile(ipa) as archive:
        entries = archive.infolist()
        if sum(e.file_size for e in entries) > 4_000_000_000:
            raise ValueError("archive_size_refused")
        for entry in entries:
            path = PurePosixPath(entry.filename)
            if path.is_absolute() or ".." in path.parts or "\\" in entry.filename or (entry.external_attr >> 16) & 0o170000 == 0o120000:
                raise ValueError("archive_path_refused")
        mains = [e.filename for e in entries if re.fullmatch(r"Payload/[^/]+[.]app/Info[.]plist", e.filename)]
        if len(mains) != 1:
            raise ValueError("archive_app_not_unique")
        raw = archive.read(mains[0])
        info = plistlib.loads(raw)
        privacy = []
        for entry in entries:
            if entry.filename.endswith("/PrivacyInfo.xcprivacy"):
                data = archive.read(entry)
                plistlib.loads(data)
                privacy.append({"path": entry.filename, "sha256": hashlib.sha256(data).hexdigest()})
        with ipa.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        return {"ipa_sha256": digest,
                "ipa_size_bytes": ipa.stat().st_size, "app_info_sha256": hashlib.sha256(raw).hexdigest(),
                "bundle_id": info.get("CFBundleIdentifier"), "build_number": str(info.get("CFBundleVersion", "")),
                "marketing_version": info.get("CFBundleShortVersionString"),
                "native_usage_descriptions": {k: v for k, v in info.items() if re.fullmatch(r"NS[A-Za-z]+UsageDescription", k) and isinstance(v, str)},
                "privacy_manifests": privacy, "evidence_kind": "signed_ipa_readback", "ipa_readback": True}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--directory", default="build")
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    candidates = list(Path(args.directory).glob("*.ipa"))
    if len(candidates) != 1:
        raise ValueError("existing_ipa_not_unique")
    result = inspect_archive(candidates[0])
    result.update(schema_version=1, generator="mycdb.appstore.native_archive_evidence", source_sha=os.environ.get("GITHUB_SHA"),
                  workflow_run_id=os.environ.get("GITHUB_RUN_ID"), repository=os.environ.get("GITHUB_REPOSITORY"),
                  observed_at=datetime.now(timezone.utc).isoformat())
    if not re.fullmatch(r"[0-9a-f]{40}", result["source_sha"] or ""):
        raise ValueError("source_sha_required")
    destination = Path(args.output)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
