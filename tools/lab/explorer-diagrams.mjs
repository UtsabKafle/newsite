// Generates the Explorer Pack interactive diagrams (all modules) from the content
// files in tools/lab/explorer-content/ and the shared compact v3 template.
// Run: node tools/lab/explorer-diagrams.mjs   (lessons.mjs calls the same function)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const LESSONS = path.join(ROOT, 'products/courses/lessons');
const COURSE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/lab/course.json'), 'utf8'));
const TPL_SCRIPT = fs.readFileSync(path.join(HERE, 'explorer-diagram-v2/script.js'), 'utf8');
const TPL_STYLE = fs.readFileSync(path.join(HERE, 'explorer-diagram-v2/styles.css'), 'utf8');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const V2_MODULES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function normaliseNode(n) {
  if (Array.isArray(n)) {
    return { id: String(n[0]), name: String(n[1] || n[0]), role: String(n[2] || ''), how: String(n[3] || ''), analogy: String(n[4] || ''), fact: String(n[5] || ''), mistake: String(n[6] || '') };
  }
  return {
    id: String(n.id), name: String(n.name || n.id), role: String(n.role || n.purpose || ''),
    how: String(n.how || n.desc || n.description || ''), analogy: String(n.analogy || ''),
    fact: String(n.fact || n.funFact || n.fun || ''), mistake: String(n.mistake || ''),
  };
}

function normaliseQuiz(q) {
  if (Array.isArray(q)) return { q: String(q[0]), opts: q[1].map(String), a: Number(q[2]), why: String(q[3] || '') };
  return { q: String(q.q), opts: (q.opts || q.options || q.o).map(String), a: Number(q.a ?? q.ans ?? q.answer ?? q.c), why: String(q.why || q.explanation || q.fb || q.fw || '') };
}

export async function loadContent() {
  const all = {};
  for (const n of V2_MODULES) {
    const file = path.join(HERE, 'explorer-content', `module${n}.mjs`);
    if (!fs.existsSync(file)) continue;
    const mod = await import('file:///' + file.replace(/\\/g, '/') + '?t=' + Date.now());
    const list = mod.default || mod.DIAGRAMS || [];
    all[n] = {};
    (Array.isArray(list) ? list : Object.values(list)).forEach((d) => { all[n][d.slug] = d; });
  }
  return all;
}

function pageHtml(m, c, d, chapterKey) {
  const eyebrow = `${esc(m.title)} · Chapter ${c.n} of ${m.chapters.length}`;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${esc(d.title)} — Interactive Diagram | Consica Labs</title>
<link rel="stylesheet" href="styles.css?v=3">
</head>
<body data-chapter="${chapterKey}">
<div id="app-root" role="main" aria-label="Interactive diagram: ${esc(d.title)}">
  <header class="ed-head">
    <div>
      <p class="ed-eyebrow">${eyebrow}</p>
      <h1>${esc(d.title)}</h1>
      <p class="ed-desc">${esc(d.desc)}</p>
    </div>
    <button id="theme-toggle" class="ed-icon" type="button" aria-label="Toggle light or dark theme" title="Toggle theme">
      <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>
    </button>
  </header>
  <div class="ed-toolbar" role="toolbar" aria-label="Diagram controls">
    <button id="play" class="ed-btn" type="button" aria-pressed="false">Play</button>
    <div class="ed-steps-nav">
      <button id="prev" class="ed-btn ghost" type="button">Prev</button>
      <span id="step-count" class="ed-step-count">1 / ${d.nodes.length}</span>
      <button id="next" class="ed-btn ghost" type="button">Next</button>
    </div>
    <label class="ed-speed" for="speed">Speed <input id="speed" type="range" min="0.25" max="4" step="0.25" value="1" aria-label="Animation speed"><span id="speed-val">1×</span></label>
    <div class="ed-zoom" role="group" aria-label="Zoom">
      <button id="zoom-out" type="button" aria-label="Zoom out">−</button>
      <span id="zoom-val">100%</span>
      <button id="zoom-in" type="button" aria-label="Zoom in">+</button>
      <button id="zoom-reset" type="button">Reset view</button>
    </div>
  </div>
  <div class="ed-grid">
    <div class="ed-canvas-card">
      <div class="ed-canvas">
        <svg id="diagram" viewBox="0 0 1000 560" role="group" aria-label="Interactive diagram: ${esc(d.title)}">
          <defs>
            <marker id="ed-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--line-strong)"/></marker>
          </defs>
          <g id="viewport"></g>
        </svg>
      </div>
      <p id="caption" class="ed-caption" aria-live="polite"></p>
    </div>
    <aside class="ed-side" aria-label="Diagram details">
      <div class="ed-progress"><span id="explore-count">Explored 0 of ${d.nodes.length} parts</span><span class="ed-meter"><i id="explore-meter"></i></span></div>
      <div id="info" class="ed-info" aria-live="polite"></div>
      <div class="ed-tour"><h2>Tour</h2><ol id="steps"></ol></div>
    </aside>
  </div>
  <section id="quiz-section" class="ed-quiz" aria-label="Knowledge check">
    <div class="ed-quiz-head"><h2>Knowledge check</h2><p id="quiz-score"></p><span class="ed-meter"><i id="quiz-meter"></i></span></div>
    <div id="quiz" class="ed-qs"></div>
    <div id="quiz-result" class="ed-result" hidden></div>
  </section>
  <div id="splash" class="ed-splash" role="status">Loading diagram</div>
  <div id="error" class="ed-error" role="alert" hidden><h2>Diagram could not load</h2><p id="error-text"></p><button type="button" class="ed-btn" onclick="location.reload()">Reload</button></div>
</div>
<script src="script.js?v=3"></script>
</body>
</html>
`;
}

export async function buildExplorerDiagrams() {
  const content = await loadContent();
  let generated = 0;
  const missing = [];
  for (const m of COURSE) {
    if (!V2_MODULES.includes(m.n) || !content[m.n]) continue;
    for (const c of m.chapters) {
      if (!c.diagram) continue;
      const slug = path.basename(c.diagram);
      const raw = content[m.n] && content[m.n][slug];
      if (!raw) { missing.push(`${m.dir}/${slug}`); continue; }
      const nodes = raw.nodes.map(normaliseNode);
      const quiz = raw.quiz.map(normaliseQuiz);
      const conns = raw.conns || nodes.slice(1).map((n, i) => [nodes[i].id, n.id]);
      const data = {
        slug, title: raw.title, desc: raw.desc || '', chapterKey: `m${m.n}c${c.n}`,
        layout: raw.layout || '', nodes, conns, quiz,
      };
      const dir = path.join(LESSONS, m.dir, c.diagram);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.html'), pageHtml(m, c, raw, data.chapterKey));
      fs.writeFileSync(path.join(dir, 'styles.css'), TPL_STYLE);
      fs.writeFileSync(path.join(dir, 'script.js'), TPL_SCRIPT.replace('__DIAGRAM_DATA__', JSON.stringify(data)));
      generated++;
    }
  }
  if (missing.length) throw new Error('Missing Explorer diagram content for: ' + missing.join(', '));
  return generated;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const n = await buildExplorerDiagrams();
  console.log(`explorer diagrams ${n}`);
}
