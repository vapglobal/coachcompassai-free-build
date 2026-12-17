#!/usr/bin/env node
// Drift guard for the one-icon rule. Verifies every icon/logo file in this repo is byte-identical to what
// engineware-core rendered from the single master (brand-icons.manifest.json), that no stray icon/logo
// file sits in public/, and that the splash colour in capacitor.config.ts matches. No dependencies.
//
// Change the icon ONCE in engineware-core:
//   python -m mycdb.branding.icons set-master --brand coachcompass --from <new.png>
//   python -m mycdb.branding.icons sync --brand coachcompass --app-repo <this repo>
// Never edit a file listed in brand-icons.manifest.json by hand (Lovable included): this check fails the build.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const manifestPath = join(root, "brand-icons.manifest.json");
const problems = [];
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

if (!existsSync(manifestPath)) {
  console.error("brand icons: brand-icons.manifest.json is missing. Run the sync from engineware-core.");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const masterPath = join(root, manifest.master.path);
if (!existsSync(masterPath)) problems.push(`missing master ${manifest.master.path}`);
else if (sha(masterPath) !== manifest.master.sha256) problems.push(`${manifest.master.path} is not the canonical icon (hash differs)`);

const known = new Set();
for (const o of manifest.outputs) {
  known.add(o.path);
  const p = join(root, o.path);
  if (!existsSync(p)) problems.push(`missing ${o.path}`);
  else if (sha(p) !== o.sha256) problems.push(`${o.path} DRIFTED from the master-derived render`);
  else if (o.op === "copy" && o.sha256 !== manifest.master.sha256) problems.push(`${o.path} is a verbatim copy but differs from the master`);
}

const g = manifest.guard;
if (g) {
  const pat = new RegExp(g.name_pattern, "i");
  const exts = new Set([".png", ".jpg", ".jpeg", ".ico", ".svg", ".webp"]);
  const walk = (d) => readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const p of walk(join(root, g.scan_dir))) {
    const rel = relative(root, p).split(sep).join("/");
    const ext = rel.slice(rel.lastIndexOf(".")).toLowerCase();
    if (!exts.has(ext) || !pat.test(rel.slice(rel.lastIndexOf("/") + 1))) continue;
    if (known.has(rel) || (g.allow_prefixes || []).some((a) => rel.startsWith(a))) continue;
    problems.push(`unmanaged icon/logo file ${rel} (not derived from the master): delete it or register it in engineware-core config/branding/app_icons.json`);
  }
}

for (const f of manifest.splash_config_files || []) {
  const p = join(root, f);
  if (existsSync(p) && !readFileSync(p, "utf8").toLowerCase().includes(manifest.tile_color.toLowerCase())) {
    problems.push(`${f} does not use the splash colour ${manifest.tile_color}`);
  }
}

if (problems.length) {
  console.error(`brand icons: ${problems.length} problem(s). One master rules every icon; fix by re-running the sync from engineware-core.`);
  for (const m of problems) console.error(`  - ${m}`);
  process.exit(1);
}
console.log(`brand icons: OK (${manifest.outputs.length} files match master ${manifest.master.sha256.slice(0, 12)})`);
