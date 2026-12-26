// Checks every local href/src in the published pages resolves to a file. Run: node tools/lab/check-links.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP = new Set(['node_modules', 'old', '.git', 'temp', 'scratch', 'contents', '.next', 'out']);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (SKIP.has(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(ROOT).filter((f) => f.endsWith('.html'));
let bad = 0, checked = 0;
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (m) => m.replace(/`[\s\S]*?`/g, ''));
  for (const m of s.matchAll(/\b(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/.test(u) || u.includes('${')) continue;
    let t = path.resolve(path.dirname(f), u);
    checked++;
    if (fs.existsSync(t) && fs.statSync(t).isDirectory()) t = path.join(t, 'index.html');
    if (!fs.existsSync(t)) { bad++; if (bad < 40) console.log(path.relative(ROOT, f), '->', u); }
  }
}
console.log(`${files.length} pages, ${checked} links, ${bad} broken`);
process.exit(bad ? 1 : 0);
