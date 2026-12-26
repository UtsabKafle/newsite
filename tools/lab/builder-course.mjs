// Builder Pack course model: chapters, reader pages and self-contained diagrams,
// all generated from tools/lab/builder-data.mjs and tools/lab/builder-content.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULE_ART } from './data.mjs';
import { icon, plate } from './layout.mjs';
import { button, crumbs, pad } from './parts.mjs';
import { BUILDER } from './builder-data.mjs';
import { BUILDER_CONTENT } from './builder-content.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const BUILDER_COURSE = BUILDER.map((b, i) => {
  const content = BUILDER_CONTENT[b.slug] || [];
  const chapters = content.map((c, j) => ({
    n: j + 1,
    title: c.title,
    sub: c.sub,
    short: c.title,
    file: `chapter-${j + 1}-${slugify(c.title)}.html`,
    diagram: `diagrams/diagram-${pad(j + 1)}-${slugify(c.title)}`,
    terms: c.vocab.length,
    quiz: c.quiz.length,
    data: c,
  }));
  return { ...b, n: i + 1, id: `b${i + 1}`, dir: `builder/${b.slug}`, chapters };
});

export const builderChapterHref = (slug, file) => `../lessons/builder/${slug}/${file}`;
export const builderDiagramHref = (slug, dir) => `../lessons/builder/${slug}/${dir}/index.html`;

/* ---------------- vocabulary autolinking ---------------- */
function makeLinker(vocab) {
  const used = new Set();
  const terms = vocab.map(([term]) => ({
    id: slugify(term),
    re: new RegExp(`(?<![A-Za-z0-9-])(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![A-Za-z0-9-])`, 'i'),
  }));
  return (text) => {
    let html = esc(text);
    for (const { id, re } of terms) {
      if (used.has(id)) continue;
      const parts = html.split(/(<[^>]+>)/g);
      for (let i = 0; i < parts.length; i += 2) {
        const m = parts[i].match(re);
        if (!m) continue;
        parts[i] = parts[i].slice(0, m.index) + `<span class="vocab cursor-pointer" onclick="scrollToVocabulary('${id}')">${m[0]}</span>` + parts[i].slice(m.index + m[0].length);
        used.add(id);
        break;
      }
      html = parts.join('');
    }
    return html;
  };
}

/* ---------------- chapter sections ---------------- */
const H2 = (t) => `<h2 class="text-3xl font-display font-bold lg:text-3xl lesson-heading">${t}</h2>`;
const P = (html) => `<p class="mt-4 text-theme-muted leading-relaxed text-[14px] lg:text-base">${html}</p>`;

function autoLinkParagraphs(link, paras) {
  return paras.map((p) => P(link(p))).join('\n');
}

export function builderSections(c, key) {
  const link = makeLinker(c.vocab);
  const panel = (title, inner) => `<div class="glass-panel p-6 lg:p-8">\n${H2(title)}\n${inner}\n</div>`;
  const sec = (id, title, inner) => `<section id="${id}">\n${panel(title, inner)}\n</section>`;
  const steps = (items) => `<ol class="mt-4 space-y-3 text-sm text-theme-muted">${items.map(([label, text], i) => `<li class="flex gap-3">
  <span class="w-6 h-6 rounded-full bg-brand-500/20 text-brand-300 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-bold">${i + 1}</span>
  <span><strong class="text-theme">${link(label)}:</strong> ${link(text)}</span>
</li>`).join('\n')}</ol>`;

  const out = [];
  out.push(sec('introduction', 'Introduction', autoLinkParagraphs(link, c.intro)));

  out.push(sec('definition', 'Definition', `${P(link(c.definition.text))}
<div class="mt-6 p-5 rounded-xl bg-brand-500/[0.03] border border-brand-500/10 analogy-card">
  <p class="text-sm font-semibold text-brand-200 mb-3">Simple ways to picture it:</p>
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
    ${c.definition.analogy.map((a) => `<div class="glass-panel p-3 text-center"><span class="text-xs text-theme-soft font-semibold block">${esc(a)}</span></div>`).join('\n    ')}
  </div>
</div>`));

  out.push(sec('real-life-example', 'Real-Life Example', `${P(link(c.example.intro))}\n${steps(c.example.steps)}`));

  const code = c.how.code ? `<p class="ch-code-label">${esc(c.how.code.label)}</p>
<pre><code>${esc(c.how.code.body)}</code></pre>` : '';
  out.push(sec('how-it-works', 'How It Works', `${P(link(c.how.text))}\n${steps(c.how.steps)}${code}`));

  const explore = c.diagram.explore.map((e) => `<li class="flex items-start gap-2">
  <svg class="w-4 h-4 mt-1 flex-shrink-0 text-brand-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
  <span>${esc(e)}</span>
</li>`).join('\n');
  out.push(`<section id="interactive-diagram">
<div class="glass-panel p-6 lg:p-8">
${H2('Interactive Diagram')}
<p class="mt-4 text-theme-muted">Launch the interactive diagram to see this in action.</p>
<a href="${key.diagram}/index.html" class="btn-primary magnetic-btn inline-flex items-center gap-2 text-sm py-3 px-6 mt-4" aria-label="Open interactive diagram">
  Open Interactive Diagram <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
</a>
<hr class="my-6 border-theme">
<p class="mt-4 text-theme-muted leading-relaxed text-[14px] lg:text-base">${esc(c.diagram.note)}</p>
<div class="mt-5 p-5 rounded-xl bg-brand-500/[0.03] border border-brand-500/10">
  <p class="text-sm font-semibold text-brand-200 mb-2">What to explore:</p>
  <ul class="space-y-2 text-sm text-theme-muted">
${explore}
  </ul>
</div>
</div>
</section>`);

  const rows = c.vocab.map(([term, def]) => {
    const id = slugify(term);
    return `<tr id="vocab-${id}"><td><span class="vocab cursor-pointer" onclick="scrollToVocabulary('${id}')">${esc(term)}</span></td><td>${esc(def)}</td></tr>`;
  }).join('');
  out.push(sec('vocabulary', 'Vocabulary Table', `<div class="mt-4 overflow-x-auto">
  <table class="vocab-table w-full text-sm">
    <thead><tr><th class="text-theme">Term</th><th class="text-theme">Definition</th></tr></thead>
    <tbody class="text-theme-muted">${rows}</tbody>
  </table>
</div>`));

  const facts = c.facts.map((f) => `<div class="glass-panel p-5 rounded-xl bg-brand-500/[0.02] border border-brand-500/10">
  <div class="w-10 h-10 rounded-lg bg-brand-500/10 flex items-center justify-center mb-3">
    <svg class="w-5 h-5 text-brand-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
  </div>
  <p class="text-sm text-theme-muted">${link(f)}</p>
</div>`).join('\n');
  out.push(sec('fun-facts', 'Fun Facts', `<div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">\n${facts}\n</div>`));

  const mis = c.misconceptions.map(([myth, truth]) => `<div class="misconception-card corrected p-5 rounded-xl bg-brand-500/[0.02] border border-brand-500/10">
  <p class="text-sm font-semibold text-red-400 mb-2">Misconception: ${link(myth)}</p>
  <p class="text-sm text-theme-muted"><span class="text-green-400 font-semibold">Truth:</span> ${link(truth)}</p>
</div>`).join('\n');
  out.push(sec('common-misconceptions', 'Common Misconceptions', `<div class="mt-4 space-y-4">\n${mis}\n</div>`));

  const quiz = c.quiz.map(([q, opts, ans], i) => `<div class="kb-check">
  <p class="text-sm font-semibold text-theme">${i + 1}. ${esc(q)}</p>
  <div class="mt-2 space-y-2 text-sm text-theme-muted">
    ${opts.map((o) => `<label class="flex items-center gap-2 cursor-pointer py-2"><input type="radio" name="${key.id}q${i + 1}" class="accent-brand-500"> ${esc(o)}</label>`).join('')}
  </div>
  <p class="mt-2 text-xs text-green-400 kb-answer"><strong>Answer:</strong> ${esc(opts[ans])}</p>
</div>`).join('\n');
  out.push(sec('knowledge-check', 'Knowledge Check', `<div class="mt-6 space-y-6">\n${quiz}\n</div>`));

  const think = c.thinking.map((t) => `<div class="glass-panel p-5 rounded-xl bg-brand-500/[0.02] border border-brand-500/10">
  <p class="text-sm text-theme-muted">${link(t)}</p>
</div>`).join('\n');
  out.push(sec('critical-thinking', 'Critical Thinking', `<div class="mt-4 space-y-4">\n${think}\n</div>`));

  const [pt, pd] = c.project;
  out.push(sec('mini-projects', 'Mini Projects', `<div class="mt-4 p-5 rounded-xl bg-brand-500/[0.03] border border-brand-500/10">
  <p class="text-sm font-semibold text-brand-200">${esc(pt)}</p>
  <p class="mt-2 text-theme-muted leading-relaxed text-[14px] lg:text-base">${link(pd)}</p>
</div>`));

  return out;
}

/* ---------------- chapter reader page ---------------- */
const pager = (prev, next, attrs = '') => `<nav class="pager" aria-label="Previous and next">
  <a href="${prev[0]}">${icon('back', 'arr back')}<span><small>${prev[2]}</small>${esc(prev[1])}</span></a>
  <a href="${next[0]}"${attrs}><span><small>${next[2]}</small>${esc(next[1])}</span>${icon('arrow', 'arr')}</a></nav>`;

export function builderChapterPage(m, bi, c) {
  const root = '../../../../../', art = MODULE_ART['builder-pack'][bi];
  const overview = `../../../builder/${m.slug}.html`;
  const prev = m.chapters[c.n - 2], next = m.chapters[c.n], nextMod = BUILDER_COURSE[bi + 1];
  const sections = builderSections(c.data, c);
  const nav = sections.map((s) => {
    const id = (s.match(/<section id="([^"]+)"/) || [, ''])[1];
    const title = (s.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, ''])[1].trim();
    return { id, title };
  });
  const crumb = crumbs([['Builder Pack', `${root}products/courses/builder-pack.html`], [esc(m.title), overview], [`Chapter ${c.n} of ${m.chapters.length}`]]);
  const head = `<header class="wrap ch-top">
  <div>${crumb}
    <h1>${esc(c.title)}</h1><p>${esc(c.sub)}</p>
    <div class="acts">${button(`${c.diagram}/index.html`, 'Open diagram')}${button('#knowledge-check', 'Take the quiz', true)}</div></div>
  <div class="ch-art tone-${art[1]}">${plate(art[0])}</div>
</header>
<div class="wrap read ch-read">
  <aside class="side" aria-label="Chapter tools">
    <nav class="index" aria-label="On this page">${nav.map((x) => `<a href="#${x.id}">${esc(x.title)}</a>`).join('')}</nav>
    <details class="ch-all"><summary>All chapters ${icon('chevron')}</summary><ol>${m.chapters.map((x) => `<li><a href="${x.file}"${x.n === c.n ? ' aria-current="page"' : ''} data-ch="${m.id}c${x.n}"><span>${pad(x.n)}</span>${esc(x.short)}<i class="tick">${icon('check')}</i></a></li>`).join('')}</ol></details>
    <button class="button quiet ch-done" type="button" data-mark="${m.id}c${c.n}">${icon('check')}<span>Mark complete</span></button>
  </aside>
  <article class="ch-body" data-chapter="${m.id}c${c.n}">
${sections.map((s) => s.replace('<section id=', '<section class="ch-sec" id=')).join('\n')}
${pager(prev ? [prev.file, prev.short, 'Previous'] : [overview, m.title, 'Module'], next ? [next.file, next.short, 'Next'] : nextMod ? [`../../../builder/${nextMod.slug}.html`, nextMod.title, 'Next module'] : [`${root}products/courses/builder-pack.html`, 'Builder Pack', 'Next pack'], next ? ` data-complete="${m.id}c${c.n}"` : '')}
  </article>
</div>`;
  return { html: head, style: '' };
}

/* ---------------- self-contained diagram files ---------------- */
export function builderDiagramFiles(c) {
  const d = c.diagram, k = d.nodes.length;
  const w = k <= 4 ? 140 : 120, h = 64, y = 240;
  const gap = k > 1 ? (740 - k * w) / (k - 1) : 0;
  const nodes = {};
  const purposes = d.nodes.map((n) => n[2]);
  d.nodes.forEach((n, i) => {
    nodes[n[0]] = {
      x: Math.round(30 + w / 2 + i * (w + gap)), y, w, h,
      desc: `${n[3]}.`,
      fields: { Role: n[2], Chapter: c.title },
      name: n[1],
    };
  });
  const challenges = d.nodes.map((n, i) => {
    const others = purposes.filter((_, j) => j !== i);
    const pos = i % k;
    others.splice(pos, 0, purposes[i]);
    return { q: `What is the role of ${n[1]}?`, opts: others, ans: pos };
  });
  const tpl = fs.readFileSync(path.join(HERE, 'templates/builder-diagram/script.js'), 'utf8');
  const body = tpl.split('\n').slice(6).join('\n');
  const script = `(function(){'use strict';\nvar NODES=${JSON.stringify(nodes)};\nvar CONNS=${JSON.stringify(d.conns.map(([from, to]) => ({ from, to })))};\nvar CHALLENGES=${JSON.stringify(challenges)};\nvar TITLE=${JSON.stringify(d.title)};\nvar DESC=${JSON.stringify(d.desc)};\n${body}`;
  const styles = fs.readFileSync(path.join(HERE, 'templates/builder-diagram/styles.css'), 'utf8');
  const t = esc(d.title);
  const index = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>${t} &mdash; Interactive Diagram | Consica Labs</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="app-root" role="main" aria-label="Interactive Diagram: ${t}">
    <div id="loading-skeleton" class="skeleton" aria-hidden="true">
      <div class="skeleton-shimmer"></div>
      <div class="skeleton-header"></div>
      <div class="skeleton-visual"></div>
      <div class="skeleton-controls"></div>
    </div>
    <div id="diagram-container" class="diagram-container" style="display:none;">
      <div id="error-boundary" class="error-boundary" role="alert" aria-live="assertive" style="display:none;"></div>
      <header class="diagram-header">
        <h1 class="diagram-title" id="diagram-title">${t}</h1>
        <div class="header-controls">
          <button id="theme-toggle" class="icon-btn" aria-label="Toggle theme" title="Toggle theme">&#9680;</button>
        </div>
      </header>
      <p class="diagram-desc">${esc(d.desc)}</p>
      <div class="toolbar">
        <div class="speed-control">
          <label for="speed-slider" class="speed-label">Speed: <span id="speed-display">1.0x</span></label>
          <input type="range" id="speed-slider" class="speed-slider" min="0.25" max="4" step="0.25" value="1" aria-label="Speed">
        </div>
        <button id="play-btn" class="ctrl-btn" aria-label="Play/Pause">&#x25b6; Play</button>
        <button id="reset-btn" class="ctrl-btn" aria-label="Reset">&#x21ba; Reset</button>
      </div>
      <div id="visual-container" class="visual-container" role="img" aria-label="Visualization">
        <svg id="diagram-svg" class="diagram-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs id="svg-defs">
            <filter id="glow"><feGaussianBlur stdDeviation="3" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="var(--accent2, #3b82f6)"/></marker>
          </defs>
        </svg>
      </div>
      <div id="info-panel" class="info-panel" role="dialog" aria-label="Info" aria-hidden="true">
        <button id="info-close" class="info-close" aria-label="Close">&#x2715;</button>
        <h2 id="info-title" class="info-title"></h2>
        <div id="info-content" class="info-content"></div>
      </div>
      <section class="challenge-section" aria-label="Challenge">
        <h2 class="section-title">Knowledge Challenge</h2>
        <div id="challenge-container" class="challenge-container"></div>
        <div id="challenge-result" class="challenge-result" style="display:none;" role="alert"></div>
      </section>
      <div id="completion-overlay" class="completion-overlay" role="dialog" aria-modal="true" style="display:none;">
        <div class="completion-card">
          <h2 class="completion-title">Complete!</h2>
          <p id="completion-score" class="completion-score"></p>
          <div id="completion-concepts" class="completion-concepts"></div>
          <button id="completion-close" class="ctrl-btn primary-btn">Continue</button>
        </div>
      </div>
    </div>
  </div>
  <script src="script.js"></script>
</body>
</html>
`;
  return { index, styles, script };
}
