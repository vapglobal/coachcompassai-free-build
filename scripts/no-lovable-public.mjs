#!/usr/bin/env node
// Build guard for rule 16 (.cursor/rules/no-lovable-public.mdc).
// Fails when the word "Lovable" appears in text a visitor can read. Zero dependencies.
// Copy into a repo's scripts/ and call from prebuild:  node scripts/no-lovable-public.mjs [--root DIR] [--list]
// Hosts, paths, package names, identifiers, imports and code comments are not user-facing and are ignored.
// Approved exceptions: <root>/.lovable-word-allowlist.json  { "entries": [ { "path": "src/x/**", "reason": "...", "approved_by": "owner", "date": "..." } ] }
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const WORD = /\blovable\b/gi;
const ROOTS = ["src", "public", "index.html", "store", "fastlane", "content", "pages", "app"];
const SKIP_DIR = new Set(["node_modules", "dist", "build", ".git", ".next", "ios", "android", "__tests__", "test", "tests", "integrations", "supabase", "downloads", "films", "screenshots", ".lovable", "docs"]);
const TEXT_EXT = /\.(tsx?|jsx?|mjs|cjs|html?|json|txt|xml|yml|yaml|webmanifest)$/i;
const SKIP_FILE = /(\.test\.|\.spec\.|package-lock|\.map$|sitemap.*\.xml$)/i;
const CODE = /\.(tsx?|jsx?|mjs|cjs)$/i;

const toRe = (g) => {
  let out = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*" && g[i + 1] === "*") { out += ".*"; i++; }
    else if (c === "*") out += "[^/]*";
    else if (".+^$(){}|[]\\".includes(c)) out += "\\" + c;
    else out += c;
  }
  return new RegExp("^" + out + "$");
};

export function scan(root) {
  const f = join(root, ".lovable-word-allowlist.json");
  const allow = (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).entries ?? [] : []).map((e) => toRe(e.path));
  const hits = [];
  const visit = (p) => {
    const st = statSync(p);
    const rel = relative(root, p).split(sep).join("/");
    if (st.isDirectory()) {
      if (SKIP_DIR.has(p.split(sep).pop())) return;
      for (const n of readdirSync(p)) visit(join(p, n));
      return;
    }
    if (!TEXT_EXT.test(p) || SKIP_FILE.test(p) || st.size > 2_000_000 || allow.some((a) => a.test(rel))) return;
    let inBlock = false;
    readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
      if (CODE.test(p)) {
        const s = line.trim();
        if (inBlock) { if (s.includes("*/")) inBlock = false; return; }
        if (s.includes("/*") && !s.includes("*/")) { inBlock = true; return; }
        if (s.startsWith("//") || s.startsWith("*") || /^(import|export)\b.*\bfrom\b/.test(s) || /^import\s+["']/.test(s)) return;
        const t = s.replace(/\/\*.*?\*\//g, "").replace(/\s\/\/.*$/, "");
        if (!WORD.test(t)) { WORD.lastIndex = 0; return; }
        WORD.lastIndex = 0;
      }
      for (const m of line.matchAll(WORD)) {
        const prev = line[m.index - 1] ?? "", next = line[m.index + m[0].length] ?? "", after = line[m.index + m[0].length + 1] ?? "";
        if (prev && "./@-_~:".includes(prev)) continue;
        if (next && "./-_".includes(next) && /[a-z]/i.test(after)) continue;
        hits.push({ file: rel, line: i + 1, text: line.trim().slice(0, 120) });
      }
    });
  };
  for (const r of ROOTS) { const p = join(root, r); if (existsSync(p)) visit(p); }
  return hits;
}

if (process.argv[1]?.endsWith("no-lovable-public.mjs")) {
  const i = process.argv.indexOf("--root");
  const hits = scan(i > -1 ? process.argv[i + 1] : process.cwd());
  if (hits.length) {
    console.error(`no-lovable-public: ${hits.length} use(s) of the word "Lovable" in shipped text (rule 16). Remove it, or add an owner-approved entry to .lovable-word-allowlist.json.`);
    for (const h of hits.slice(0, process.argv.includes("--list") ? 5000 : 40)) console.error(`  ${h.file}:${h.line} | ${h.text}`);
    process.exit(1);
  }
  console.log("no-lovable-public: ok");
}
