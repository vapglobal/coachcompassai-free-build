"""Content sensitivity gate: pre-flight and post-flight for every EngineWare app build and web deploy.

Owner order 2026-11-02: nothing internal ships to the public. A demo build had shown real family names, the App
Store build checklist ("run npm install", "enroll in Apple Developer") and platform admin tabs. This gate fails a
build when the shipped files carry any of:

- real people's names (stored only as salted hashes of lowercase word pairs/triples, never as text),
- internal build, signing or release steps, secrets, internal hosts/repos, platform-owner admin screens,
- source maps or env files; documents and prompt text are warnings.

One file, stdlib only, so the SAME code runs in three places:

1. App CI (pre-flight): ``install`` copies this file verbatim to ``scripts/engineware/content_gate.py`` in the app
   repo with the rendered rules; the iOS workflow and the web gate workflow run
   ``python3 scripts/engineware/content_gate.py scan --rules scripts/engineware/content_gate.rules.json``.
2. Dispatcher (pre-flight): ``scripts/appstore/dispatch_ios_testflight.py`` scans the local checkout first.
3. Post-flight: ``python -m mycdb.appstore.content_gate postflight --app coachcompass`` fetches the live site,
   its JS/CSS bundles and their ``.map`` siblings and scans what the public actually receives.

Rules: ``config/appstore/content_gate.json`` (platform) + the ``content_gate`` block of
``config/appstore/apps/<slug>.json`` (targets, allow-list with a reason per entry).
Spec: docs/architecture/APP_CONTENT_SENSITIVITY_GATE_2026-11-02.md.
"""
from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import re
import urllib.error
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

SALT = "cg1:"
_WORD = re.compile(r"[A-Za-z]+")
_ASSET = re.compile(r"""(?:src|href)=["']([^"']+\.(?:js|css|mjs))["']""")
_CHUNK = re.compile(r"""["'`](\./[A-Za-z0-9_.-]+\.js|/?assets/[A-Za-z0-9_.-]+\.js)["'`]""")
INSTALL_DIR = "scripts/engineware"


def phrase_hash(phrase: str) -> str:
    """Hash for the name deny-list. Add a name with: python content_gate.py hash "first last"."""
    words = " ".join(w.lower() for w in _WORD.findall(phrase))
    return hashlib.sha256((SALT + words).encode()).hexdigest()[:24]


def _platform_root() -> Path:
    return Path(__file__).resolve().parents[3]


def load_rules(slug: Optional[str] = None, root: Optional[Path] = None) -> Dict[str, Any]:
    """Platform rules merged with the app's content_gate block (platform mode only)."""
    root = root or _platform_root()
    rules = json.loads((root / "config/appstore/content_gate.json").read_text(encoding="utf-8"))
    rules.pop("_doc", None)
    app_block: Dict[str, Any] = {}
    if slug:
        app_path = root / f"config/appstore/apps/{slug}.json"
        if app_path.exists():
            app_block = json.loads(app_path.read_text(encoding="utf-8")).get("content_gate") or {}
    rules["app"] = slug
    rules["targets"] = app_block.get("targets") or rules.get("default_targets") or ["src", "public", "dist"]
    rules["allow"] = app_block.get("allow") or []
    rules["hashed_phrases"] = sorted(set(rules.get("hashed_phrases", [])) | set(app_block.get("hashed_phrases", [])))
    return rules


def _allowed(rules: Dict[str, Any], rule_id: str, rel: str) -> bool:
    for a in rules.get("allow", []):
        if a.get("rule") == rule_id and fnmatch.fnmatch(rel, a.get("path", "*")):
            return True
    return False


def scan_text(text: str, rel: str, rules: Dict[str, Any], compiled=None) -> List[Dict[str, Any]]:
    if compiled is None:
        compiled = [(p, re.compile(p["regex"])) for p in rules.get("patterns", [])]
    hashes = set(rules.get("hashed_phrases", []))
    out: List[Dict[str, Any]] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        if len(line) > 4000:  # minified bundles: scan in windows so excerpts stay short
            chunks = [(i, line[i:i + 4000]) for i in range(0, len(line), 3800)]
        else:
            chunks = [(0, line)]
        for _, chunk in chunks:
            for pat, rx in compiled:
                m = rx.search(chunk)
                if m and not _allowed(rules, pat["id"], rel):
                    s = max(m.start() - 40, 0)
                    out.append({"rule": pat["id"], "severity": pat["severity"], "path": rel, "line": lineno,
                                "excerpt": chunk[s:m.end() + 40].strip()[:160]})
            if hashes and not _allowed(rules, "real-names", rel):
                words = [w.lower() for w in _WORD.findall(chunk)]
                for n in (2, 3):
                    for i in range(len(words) - n + 1):
                        if phrase_hash(" ".join(words[i:i + n])) in hashes:
                            out.append({"rule": "real-names", "severity": "block", "path": rel, "line": lineno,
                                        "excerpt": "[a real person's name; text withheld]"})
                            break
    return out


def _file_rule_hits(rel: str, rules: Dict[str, Any]) -> List[Dict[str, Any]]:
    name = rel.rsplit("/", 1)[-1]
    hits = []
    for fr in rules.get("file_rules", []):
        if fnmatch.fnmatch(name, fr["glob"]) and name not in fr.get("except", []) and not _allowed(rules, fr["id"], rel):
            hits.append({"rule": fr["id"], "severity": fr["severity"], "path": rel, "line": 0, "excerpt": fr["why"]})
    return hits


def scan_paths(root: Path, targets: Iterable[str], rules: Dict[str, Any]) -> List[Dict[str, Any]]:
    root = Path(root)
    compiled = [(p, re.compile(p["regex"])) for p in rules.get("patterns", [])]
    skip_dirs = set(rules.get("skip_dirs", []))
    skip_suffixes = tuple(rules.get("skip_suffixes", []))
    text_suffixes = tuple(rules.get("text_suffixes", []))
    findings: List[Dict[str, Any]] = []
    for t in targets:
        base = root / t
        if not base.exists():
            continue
        files = [base] if base.is_file() else [p for p in base.rglob("*") if p.is_file()]
        for f in files:
            rel = f.relative_to(root).as_posix()
            if set(f.relative_to(root).parts[:-1]) & skip_dirs or rel.endswith(skip_suffixes):
                continue
            findings += _file_rule_hits(rel, rules)
            findings += [dict(h, line=0) for h in scan_text(rel, rel, rules, []) if h["rule"] == "real-names"]
            if f.suffix.lower() not in text_suffixes or f.stat().st_size > rules.get("max_file_bytes", 8_000_000):
                continue
            findings += scan_text(f.read_text(encoding="utf-8", errors="replace"), rel, rules, compiled)
    return findings


def _get(url: str, timeout: int = 30) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": "EngineWare-content-gate/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception:  # noqa: BLE001 - network failure is reported as status 0
        return 0, ""


def scan_url(base_url: str, rules: Dict[str, Any], extra_paths: Iterable[str] = ()) -> List[Dict[str, Any]]:
    """Post-flight: what the public receives. Index, every JS/CSS bundle, and a probe for each bundle's .map."""
    base_url = base_url.rstrip("/") + "/"
    findings: List[Dict[str, Any]] = []
    status, html = _get(base_url)
    if status != 200:
        return [{"rule": "postflight-fetch", "severity": "block", "path": base_url, "line": 0,
                 "excerpt": f"HTTP {status}"}]
    findings += scan_text(html, "index.html", rules)
    host = urllib.parse.urlparse(base_url).netloc
    queue = [urllib.parse.urljoin(base_url, ref) for ref in _ASSET.findall(html)]
    seen = set()
    while queue:  # entry bundles, then every lazy chunk they import ("./X.js" or "/assets/X.js")
        url = queue.pop(0)
        if url in seen or urllib.parse.urlparse(url).netloc != host:
            continue
        seen.add(url)
        code, body = _get(url, 60)
        rel = urllib.parse.urlparse(url).path.lstrip("/")
        if code == 200:
            findings += scan_text(body, rel, rules)
            queue += [urllib.parse.urljoin(url if m.group(1).startswith("./") else base_url, m.group(1))
                      for m in _CHUNK.finditer(body)]
        map_code, map_body = _get(url + ".map", 30)
        if map_code == 200 and map_body.lstrip().startswith("{"):
            findings.append({"rule": "source-maps", "severity": "block", "path": rel + ".map", "line": 0,
                             "excerpt": "source map is publicly downloadable"})
    for p in extra_paths:
        code, body = _get(urllib.parse.urljoin(base_url, p))
        if code == 200 and body:
            findings += scan_text(body, p, rules)
    return findings


def summarize(findings: List[Dict[str, Any]]) -> Dict[str, Any]:
    blocks = [f for f in findings if f["severity"] == "block"]
    by_rule: Dict[str, int] = {}
    for f in findings:
        by_rule[f["rule"]] = by_rule.get(f["rule"], 0) + 1
    return {"verdict": "block" if blocks else "pass", "blocks": len(blocks),
            "warnings": len(findings) - len(blocks), "by_rule": by_rule}


def _print(findings: List[Dict[str, Any]], summary: Dict[str, Any], label: str) -> None:
    for f in findings:
        mark = "BLOCK" if f["severity"] == "block" else "warn "
        print(f"{mark} {f['rule']:<15} {f['path']}:{f['line']}  {f['excerpt']}")
    print(f"content_gate {label}: {summary['verdict'].upper()} blocks={summary['blocks']} "
          f"warnings={summary['warnings']} by_rule={json.dumps(summary['by_rule'])}")


def _write_report(slug: str, kind: str, findings, summary, target: str) -> Optional[Path]:
    try:
        out = _platform_root() / "diagnostics/appstore/content_gate"
        out.mkdir(parents=True, exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        path = out / f"{slug}_{kind}_{ts}.json"
        path.write_text(json.dumps({"app": slug, "kind": kind, "target": target, "at": ts, **summary,
                                    "findings": findings}, indent=2), encoding="utf-8")
        return path
    except OSError:
        return None


def render_rules(slug: str) -> str:
    rules = load_rules(slug)
    rules["_doc"] = (f"GENERATED by EngineWare mycdb.appstore.content_gate install --app {slug}. Do not edit here: "
                     "change config/appstore/content_gate.json or config/appstore/apps/<slug>.json in engineware-core "
                     "and re-run install. CI runs: python3 scripts/engineware/content_gate.py scan --rules "
                     "scripts/engineware/content_gate.rules.json")
    return json.dumps(rules, indent=2, sort_keys=True) + "\n"


WEB_WORKFLOW = """# GENERATED by EngineWare mycdb.appstore.content_gate install. Do not edit here.
# Pre-flight content sensitivity gate for every push and pull request (the web deploy path).
name: Content gate

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch: {}

jobs:
  gate:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - name: EngineWare content sensitivity gate
        run: python3 scripts/engineware/content_gate.py scan --rules scripts/engineware/content_gate.rules.json
"""


def install(slug: str, repo: Path, check: bool = False) -> int:
    """Copy this file + rendered rules + the web gate workflow into the app repo (or, with check, report drift)."""
    repo = Path(repo)
    want = {f"{INSTALL_DIR}/content_gate.py": Path(__file__).read_text(encoding="utf-8"),
            f"{INSTALL_DIR}/content_gate.rules.json": render_rules(slug),
            ".github/workflows/content-gate.yml": WEB_WORKFLOW}
    drift = []
    for rel, body in want.items():
        dest = repo / rel
        have = dest.read_text(encoding="utf-8") if dest.exists() else None
        if have != body:
            drift.append(rel)
            if not check:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(body, encoding="utf-8", newline="\n")
    if check:
        print("content_gate install --check: " + ("OK, no drift" if not drift else f"DRIFT in {drift}"))
        return 1 if drift else 0
    print(f"content_gate install: wrote {drift or 'nothing (already current)'} into {repo}")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(prog="content_gate", description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan", help="pre-flight: scan files in a checkout")
    s.add_argument("targets", nargs="*")
    s.add_argument("--rules", help="rules JSON (app repo mode)")
    s.add_argument("--app", help="app slug (platform mode)")
    s.add_argument("--root", default=".")
    s.add_argument("--json", action="store_true")
    p = sub.add_parser("postflight", help="post-flight: scan the live site")
    p.add_argument("--app", required=True)
    p.add_argument("--url")
    i = sub.add_parser("install", help="copy gate + rendered rules into an app repo")
    i.add_argument("--app", required=True)
    i.add_argument("--repo", required=True)
    i.add_argument("--check", action="store_true")
    h = sub.add_parser("hash", help="hash a name for the deny-list (prints the hash only)")
    h.add_argument("phrase")
    a = ap.parse_args(argv)

    if a.cmd == "hash":
        print(phrase_hash(a.phrase))
        return 0
    if a.cmd == "install":
        return install(a.app, Path(a.repo), check=a.check)
    if a.cmd == "scan":
        rules = json.loads(Path(a.rules).read_text(encoding="utf-8")) if a.rules else load_rules(a.app)
        targets = a.targets or rules.get("targets") or rules.get("default_targets")
        findings = scan_paths(Path(a.root), targets, rules)
        summary = summarize(findings)
        if a.json:
            print(json.dumps({**summary, "findings": findings}, indent=2))
        else:
            _print(findings, summary, f"pre-flight {a.root}")
        if a.app and not a.rules:
            _write_report(a.app, "preflight", findings, summary, str(Path(a.root).resolve()))
        return 1 if summary["verdict"] == "block" else 0
    if a.cmd == "postflight":
        rules = load_rules(a.app)
        url = a.url
        if not url:
            app = json.loads((_platform_root() / f"config/appstore/apps/{a.app}.json").read_text(encoding="utf-8"))
            url = "https://" + app["domains"][0]
        findings = scan_url(url, rules, extra_paths=(rules.get("postflight_paths") or []))
        summary = summarize(findings)
        _print(findings, summary, f"post-flight {url}")
        rep = _write_report(a.app, "postflight", findings, summary, url)
        if rep:
            print(f"report: {rep}")
        return 1 if summary["verdict"] == "block" else 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
