// Re-skins the lesson, module and diagram pages in products/courses/lessons plus the standalone tools.
// Idempotent. Run: node tools/lab/lessons.mjs   (after changing the nav, footer or legacy.css)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page, head } from './layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LESSONS = path.join(ROOT, 'products/courses/lessons');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rootOf = (file) => '../'.repeat(path.relative(ROOT, file).split(path.sep).length - 1);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

const TW = `<script src="https://cdn.tailwindcss.com"></script>
<script>tailwind.config={corePlugins:{preflight:false},theme:{extend:{colors:{brand:{DEFAULT:'#0959C8',50:'#EAF1FD',100:'#D3E2FB',200:'#A9C7F7',300:'#6F9FEE',400:'#3A7BE0',500:'#0959C8',600:'#0747A3',700:'#05367A',800:'#032652',900:'#021629'},surface:{dark:'#0b1017',darker:'#0b1017'}},fontFamily:{display:['Bricolage Grotesque','Figtree','sans-serif'],body:['Figtree','sans-serif']}}}};</script>`;
const LESSON_CSS = ['tokens', 'shapes', 'base', 'components', 'legacy'];

let pages = 0, diagrams = 0, tools = 0;

// ---- lesson and module pages ----
for (const file of walk(LESSONS).filter((f) => f.endsWith('.html') && !f.includes('/diagrams/'))) {
  const src = fs.readFileSync(file, 'utf8');
  const main = src.match(/<main[^>]*>([\s\S]*?)<\/main>/);
  if (!main) { console.warn('no <main>:', rel(file)); continue; }
  const title = src.match(/<title>([\s\S]*?)<\/title>/)[1];
  const desc = (src.match(/<meta name="description" content="([^"]*)"/) || [, title])[1];
  const style = (src.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
  const root = rootOf(file);
  const html = page({
    file: rel(file), root, title, desc, css: LESSON_CSS,
    extraHead: `${TW}\n<style>${style}</style>`,
    mainClass: 'lesson static-main',
    body: main[1],
  });
  fs.writeFileSync(file, html);
  pages++;
}

// ---- diagrams ----
const FIG = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@500;600;700;800&display=swap">';
for (const file of walk(LESSONS).filter((f) => f.endsWith('/index.html') && f.includes('/diagrams/'))) {
  let s = fs.readFileSync(file, 'utf8');
  const root = rootOf(file);
  s = s.replace(/<!--lab:head-->[\s\S]*?<!--\/lab:head-->\n?/, '').replace(/<!--lab:bar-->[\s\S]*?<!--\/lab:bar-->\n?/, '');
  s = s.replace(/<link rel="icon"[^>]*>\s*/g, '');
  const moduleDir = path.dirname(path.dirname(path.dirname(file)));
  const overview = fs.readdirSync(moduleDir).find((n) => n.endsWith('.html') && !n.startsWith('chapter-'));
  const backHref = overview ? `../../${overview}` : '../../../../';
  const headBlock = `<!--lab:head-->\n<link rel="icon" href="${root}assets/icons/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="${root}assets/icons/favicon-32.png" type="image/png" sizes="32x32">\n<link rel="apple-touch-icon" href="${root}assets/icons/apple-touch-icon.png">\n<meta name="theme-color" content="#0959c8">\n${FIG}\n<link rel="stylesheet" href="${root}shared/lab/css/diagram.css">\n<!--/lab:head-->\n`;
  const barBlock = `<!--lab:bar-->\n<div class="lab-bar"><a class="lab-home" href="${root}index.html" aria-label="Consica Labs home"><img src="${root}assets/icons/favicon-32.png" alt="" width="32" height="32">Consica Labs</a><a href="${backHref}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>Module</a></div>\n<!--/lab:bar-->\n`;
  // diagram.css must come after the diagram's own styles.css, so it goes just before </head>
  s = s.replace('</head>', headBlock + '</head>').replace(/<body([^>]*)>\n?/, (m) => m + barBlock);
  fs.writeFileSync(file, s);
  diagrams++;
}

// ---- standalone tools: favicon and theme colour only ----
for (const f of ['tools/codequest.html', 'tools/html.html', 'tools/psim.html', 'tools/sim.html', 'tools/python.html', 'tools/webpage.html', 'tools/journey-of-a-webpage/index.html']) {
  const file = path.join(ROOT, f);
  let s = fs.readFileSync(file, 'utf8');
  const root = rootOf(file);
  s = s.replace(/<!--lab:icons-->[\s\S]*?<!--\/lab:icons-->\r?\n?/, '').replace(/<link rel="(?:shortcut )?icon"[^>]*>\s*/g, '').replace(/<meta name="theme-color"[^>]*>\s*/g, '');
  const block = `<!--lab:icons-->\n<link rel="icon" href="${root}assets/icons/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="${root}assets/icons/favicon-32.png" type="image/png" sizes="32x32">\n<link rel="apple-touch-icon" href="${root}assets/icons/apple-touch-icon.png">\n<meta name="theme-color" content="#0959c8">\n<!--/lab:icons-->\n`;
  s = s.replace('</head>', block + '</head>');
  fs.writeFileSync(file, s);
  tools++;
}
console.log(`lessons ${pages}, diagrams ${diagrams}, tools ${tools}`);
