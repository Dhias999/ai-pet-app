// Syntax-check every JavaScript the app ships:
// - service-worker.js and face-api.min.js as standalone files
// - every inline <script> block in index.html (module scripts are
//   written out as .mjs so `node --check` parses them as modules)
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

function check(file) {
  execFileSync("node", ["--check", file], { stdio: "inherit" });
  console.log(`syntax OK: ${file}`);
}

check("service-worker.js");
check("face-api.min.js");

const html = readFileSync("index.html", "utf8");
const scriptRe = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
const tmp = mkdtempSync(join(tmpdir(), "inline-"));
let count = 0;
let m;
while ((m = scriptRe.exec(html)) !== null) {
  const attrs = m[1] || "";
  const code = m[2];
  if (!code.trim()) continue;
  const isModule = /type\s*=\s*"module"/.test(attrs);
  const file = join(tmp, `inline-${count}${isModule ? ".mjs" : ".js"}`);
  writeFileSync(file, code);
  check(file);
  count++;
}
console.log(`inline scripts checked: ${count}`);
if (count === 0) {
  console.error("no inline scripts found in index.html — extraction is broken");
  process.exit(1);
}
