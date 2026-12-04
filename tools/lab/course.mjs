// Academy pages: module overviews, Builder Pack modules and the chapter reader.
// Source of truth for structure: tools/lab/course.json (modules, chapters, diagrams) and builder-data.mjs.
// Chapter bodies are read from the existing chapter files and re-wrapped, so this is idempotent.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, PACKS } from './data.mjs';
import { BUILDER } from './builder-data.mjs';
import { icon } from './icons.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const COURSE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/lab/course.json'), 'utf8'));
const TONES = ['azure', 'sky', 'aqua', 'cobalt'];
const SHAPES = ['cookie', 'flower', 'sunny', 'clover', 'burst', 'pebble'];
const tone = (n) => TONES[(n - 1) % 4];
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => s.replace(/\s+\u2014\s+/g, ', ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clean = (t) => t.replace(/\s*[\u2014|-]\s*Interactive Diagram.*$/i, '').trim();
const mail = (subject) => `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const COURSE_CSS = ['tokens', 'shapes', 'base', 'components', 'pages', 'course'];
export const READER_CSS = ['tokens', 'shapes', 'base', 'components', 'utilities', 'legacy', 'course'];
export const moduleHref = (m) => `products/courses/lessons/${m.dir}/${m.file}`;

const crumbs = (items) => `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([label, href], i) => (href ? `<a href="${href}">${label}</a>` : `<span aria-current="page">${label}</span>`) + (i < items.length - 1 ? icon('chevron', 'ic crumb-sep') : '')).join('')}</nav>`;

function stat(n, label) { return `<div class="stat"><b>${n}</b><span>${label}</span></div>`; }

/* ---------------- module overview ---------------- */
export function modulePage(m) {
  const root = '../../../../';
  const t = tone(m.n);
  const diagrams = m.chapters.filter((c) => c.diagram).length + m.extras.length;
  const terms = m.chapters.reduce((a, c) => a + c.terms, 0);
  const questions = m.chapters.reduce((a, c) => a + c.quiz, 0);
  const prev = COURSE[m.n - 2], next = COURSE[m.n];
  const rail = COURSE.map((x) => `<a class="rail-chip${x.n === m.n ? ' is-on' : ''}" href="${x.n === m.n ? '#' : `../${x.dir}/${x.file}`}"${x.n === m.n ? ' aria-current="page"' : ''}><b>${pad(x.n)}</b><span>${x.title}</span></a>`).join('');
  const rows = m.chapters.map((c, i) => `<li class="chrow rv" style="--i:${i % 4}" data-ch="m${m.n}c${c.n}">
      <a class="chrow-main" href="${c.file}"><span class="chrow-num">${pad(c.n)}</span><span class="chrow-text"><h3>${esc(c.short || c.title)}</h3><p>${esc(c.sub)}</p></span></a>
      <span class="chrow-meta"><span class="meta-chip">${c.terms} terms</span><span class="meta-chip">${c.quiz} questions</span></span>
      ${c.diagram ? `<a class="chrow-diag" href="${c.diagram}/index.html" aria-label="Open the diagram for ${esc(c.short || c.title)}">${icon('network')}<span>Diagram</span></a>` : ''}
      <span class="chrow-done" aria-hidden="true">${icon('check')}</span></li>`).join('');
  const extras = m.extras.length ? `<section class="block-sm"><div class="wrap">
    <h2 class="h2 rv">More diagrams</h2>
    <ul class="dgrid">${m.extras.map((e, i) => `<li class="rv" style="--i:${i % 4}"><a class="dtile" href="${e.dir}/index.html"><span class="ico shp shp-${SHAPES[i % 6]} t-${TONES[i % 4]}">${icon('network')}</span><span>${esc(clean(e.title))}</span>${icon('arrow')}</a></li>`).join('')}</ul>
  </div></section>` : '';
  const body = `<section class="mhero"><div class="wrap">
  ${crumbs([['Academy', `${root}products/academy.html`], ['Explorer Pack', `${root}products/courses/explorer-pack.html`], [`Module ${pad(m.n)}`, '']])}
  <div class="mhero-card tn-${t}">
    <div class="mhero-text">
      <span class="chip">Module ${pad(m.n)} of ${COURSE.length}</span>
      <h1 class="display">${esc(m.title)}</h1>
      <p class="lede">${esc(m.subtitle)}</p>
      <div class="btn-pair"><a class="btn" href="${m.chapters[0].file}" data-start="m${m.n}" data-first="${m.chapters[0].file}">Start chapter 1 ${icon('arrow')}</a><a class="btn btn-tonal" href="#chapters">All chapters</a></div>
    </div>
    <div class="mhero-art"><span class="mhero-shape shp shp-${SHAPES[(m.n - 1) % 6]} t-${t}"></span><b class="mhero-num">${pad(m.n)}</b></div>
  </div>
  <div class="stats">${stat(m.chapters.length, 'Chapters')}${stat(diagrams, 'Diagrams')}${stat(terms, 'Terms')}${stat(questions, 'Questions')}
    <div class="stat stat-prog" data-prog="m${m.n}" data-total="${m.chapters.length}"><b data-prog-n>0%</b><span>Complete</span><i class="meter"><i></i></i></div></div>
  <div class="rail" role="navigation" aria-label="Modules">${rail}</div>
</div></section>

<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">What you will learn</h2></div>
  <div>
    ${m.paras.length ? `<div class="prose rv">${m.paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    <ul class="outcomes">${m.outcomes.map((o, i) => `<li class="rv" style="--i:${i % 2}"><span class="ico shp shp-${SHAPES[i % 6]} t-${TONES[i % 4]}">${icon('check')}</span><span>${esc(o)}</span></li>`).join('')}</ul>
  </div>
</div></section>

<section class="block-sm" id="chapters"><div class="wrap">
  <h2 class="h2 rv">Chapters</h2>
  <ol class="chlist">${rows}</ol>
</div></section>
${extras}
<section class="block-sm"><div class="wrap">
  <div class="related">
    ${prev ? `<a href="../${prev.dir}/${prev.file}">${icon('back')}<span>${esc(prev.title)}</span></a>` : `<a href="${root}products/courses/explorer-pack.html">${icon('back')}<span>Explorer Pack</span></a>`}
    ${next ? `<a href="../${next.dir}/${next.file}"><span>${esc(next.title)}</span>${icon('arrow')}</a>` : `<a href="${root}products/courses/builder-pack.html"><span>Builder Pack</span>${icon('arrow')}</a>`}
  </div>
</div></section>`;
  return { file: moduleHref(m), root, title: `${m.title} | Explorer Pack | Consica Academy`, desc: m.subtitle, css: COURSE_CSS, body, scripts: '\n<script src="' + root + 'shared/lab/js/course.js" defer></script>' };
}

/* ---------------- builder pack module ---------------- */
export function builderPage(b, i) {
  const root = '../../../';
  const prev = BUILDER[i - 1], next = BUILDER[i + 1];
  const rail = BUILDER.map((x, j) => `<a class="rail-chip${j === i ? ' is-on' : ''}" href="${j === i ? '#' : x.slug + '.html'}"><b>${pad(j + 1)}</b><span>${x.title}</span></a>`).join('');
  const body = `<section class="mhero"><div class="wrap">
  ${crumbs([['Academy', `${root}products/academy.html`], ['Builder Pack', '../builder-pack.html'], [`Module ${pad(i + 1)}`, '']])}
  <div class="mhero-card tn-${b.tone}">
    <div class="mhero-text">
      <span class="chip">Module ${pad(i + 1)} of ${BUILDER.length}</span>
      <h1 class="display">${esc(b.title)}</h1>
      <p class="lede">${esc(b.blurb)}</p>
      <div class="btn-pair"><a class="btn" href="${mail('Syllabus request: ' + b.title)}">Request syllabus ${icon('arrow')}</a>${b.link ? `<a class="btn btn-tonal" href="${root}${b.link[0]}">${b.link[1]}</a>` : '<a class="btn btn-tonal" href="#units">Units</a>'}</div>
    </div>
    <div class="mhero-art"><span class="mhero-shape shp shp-${SHAPES[i % 6]} t-${b.tone}"></span><b class="mhero-num">${pad(i + 1)}</b></div>
  </div>
  <div class="stats">${stat(b.units.length, 'Units')}${stat(b.outcomes.length, 'Outcomes')}${stat(b.projects.length, 'Projects')}${stat(b.tools.length, 'Tools')}</div>
  <div class="rail" role="navigation" aria-label="Modules">${rail}</div>
</div></section>

<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">What you will learn</h2></div>
  <ul class="outcomes">${b.outcomes.map((o, j) => `<li class="rv" style="--i:${j % 2}"><span class="ico shp shp-${SHAPES[j % 6]} t-${TONES[j % 4]}">${icon('check')}</span><span>${esc(o)}</span></li>`).join('')}</ul>
</div></section>

<section class="block-sm" id="units"><div class="wrap">
  <h2 class="h2 rv">Units</h2>
  <ol class="chlist">${b.units.map(([t, d], j) => `<li class="chrow chrow-static rv" style="--i:${j % 4}"><div class="chrow-main"><span class="chrow-num">${pad(j + 1)}</span><span class="chrow-text"><h3>${esc(t)}</h3><p>${esc(d)}</p></span></div></li>`).join('')}</ol>
</div></section>

<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">Projects</h2></div>
  <ul class="rows">${b.projects.map(([t, d], j) => `<li class="rv" style="--i:${j}"><span class="ico shp shp-${SHAPES[(j + 2) % 6]} t-${TONES[(j + 1) % 4]}">${icon('flask')}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ul>
</div></section>

<section class="block-sm"><div class="wrap"><div class="chips">${b.tools.map((t) => `<span class="chip chip-line">${esc(t)}</span>`).join('')}</div></div></section>

<section class="block-sm"><div class="wrap">
  <div class="related">
    ${prev ? `<a href="${prev.slug}.html">${icon('back')}<span>${esc(prev.title)}</span></a>` : `<a href="../builder-pack.html">${icon('back')}<span>Builder Pack</span></a>`}
    ${next ? `<a href="${next.slug}.html"><span>${esc(next.title)}</span>${icon('arrow')}</a>` : `<a href="../builder-pack.html"><span>Builder Pack</span>${icon('arrow')}</a>`}
  </div>
</div></section>`;
  return { file: `products/courses/builder/${b.slug}.html`, root, title: `${b.title} | Builder Pack | Consica Academy`, desc: b.blurb, css: COURSE_CSS, body, current: 'products' };
}

/* ---------------- chapter reader ---------------- */
const DENY = /^(?:\.static-main|\.mobile-bottom-nav|\.scrollbar-hide|\.safe-top|\.card-3d|\.lesson-heading|\.analogy-card|\.comparison-grid|\.internet-vs-web|\.vocab|\.vocab-table|\.kb-check|\.kb-answer|\.misconception-card|\.glass-panel|#mobile-drawer)/;
function rules(css) {
  const out = []; let depth = 0, start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') { depth--; if (depth === 0) { out.push(css.slice(start, i + 1).trim()); start = i + 1; } }
  }
  return out.filter(Boolean);
}
export function keepStyle(css) {
  const keep = [];
  for (const r of rules(css)) {
    if (r.startsWith('@media')) {
      const inner = rules(r.slice(r.indexOf('{') + 1, r.lastIndexOf('}'))).filter((x) => !DENY.test(x.replace(/^[\s,]+/, '')) && !/^(?:\.static-main|\.vocab-table|\.glass-panel)/.test(x));
      if (inner.length) keep.push(`${r.slice(0, r.indexOf('{') + 1)}${inner.join('')}}`);
    } else if (!DENY.test(r) && !/^[.#]?[\w-]+\s*,\s*\.(?:vocab|kb)/.test(r)) keep.push(r);
  }
  return keep.join('\n');
}

function sections(main) {
  const out = [];
  for (const m of main.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)) {
    const inner = m[2];
    if (/Chapter Navigation/.test(inner)) continue;
    const h2 = (inner.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, ''])[1].replace(/<[^>]+>/g, '').trim();
    if (!h2) continue;
    const id = (m[1].match(/id="([^"]+)"/) || [, slug(h2)])[1];
    out.push({ id, title: h2, inner });
  }
  return out;
}

export function chapterPage(m, c, src) {
  const root = '../../../../';
  const main = (src.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [, src])[1];
  const secs = sections(main);
  const style = keepStyle((src.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1]);
  const prev = m.chapters[c.n - 2], next = m.chapters[c.n];
  const nextMod = COURSE[m.n];
  const t = tone(m.n);
  const kc = secs.find((s) => s.id === 'knowledge-check');
  const toc = secs.map((s, i) => `<li><a href="#${s.id}" data-spy="${s.id}"><span>${pad(i + 1)}</span>${esc(s.title)}</a></li>`).join('');
  const others = m.chapters.map((x) => `<li><a href="${x.file}"${x.n === c.n ? ' aria-current="page"' : ''} data-ch="m${m.n}c${x.n}"><span>${pad(x.n)}</span>${esc(x.short || x.title)}<i class="tick">${icon('check')}</i></a></li>`).join('');
  const body = secs.map((s, i) => `<section class="ch-sec" id="${s.id}" data-n="${pad(i + 1)}">${s.inner}</section>`).join('\n');
  const pager = `<nav class="pager" aria-label="Chapter navigation">
    ${prev ? `<a class="pg pg-prev" href="${prev.file}">${icon('back')}<span><i>Previous</i><b>${esc(prev.short || prev.title)}</b></span></a>` : `<a class="pg pg-prev" href="${m.file}">${icon('back')}<span><i>Module</i><b>${esc(m.title)}</b></span></a>`}
    ${next ? `<a class="pg pg-next" href="${next.file}" data-complete="m${m.n}c${c.n}"><span><i>Next</i><b>${esc(next.short || next.title)}</b></span>${icon('arrow')}</a>`
      : nextMod ? `<a class="pg pg-next" href="../${nextMod.dir}/${nextMod.file}" data-complete="m${m.n}c${c.n}"><span><i>Next module</i><b>${esc(nextMod.title)}</b></span>${icon('arrow')}</a>`
        : `<a class="pg pg-next" href="${root}products/courses/builder-pack.html" data-complete="m${m.n}c${c.n}"><span><i>Next pack</i><b>Builder Pack</b></span>${icon('arrow')}</a>`}
  </nav>`;
  const html = `<header class="chero"><div class="wrap">
  ${crumbs([['Academy', `${root}products/academy.html`], ['Explorer Pack', `${root}products/courses/explorer-pack.html`], [`Module ${pad(m.n)}`, m.file], [`Chapter ${pad(c.n)}`, '']])}
  <div class="chero-card tn-${t}">
    <div class="chero-text">
      <span class="chip">Chapter ${c.n} of ${m.chapters.length}</span>
      <h1 class="display">${esc(c.title)}</h1>
      <p class="lede">${esc(c.sub)}</p>
      <div class="btn-pair">${c.diagram ? `<a class="btn" href="${c.diagram}/index.html">Open diagram ${icon('arrow')}</a>` : ''}${kc ? `<a class="btn btn-tonal" href="#knowledge-check">Take the quiz</a>` : ''}</div>
    </div>
    <div class="stats stats-in">${stat(secs.length, 'Sections')}${stat(c.terms, 'Terms')}${stat(c.quiz, 'Questions')}</div>
  </div>
</div></header>
<div class="wrap ch-grid">
  <aside class="ch-aside" aria-label="Chapter tools">
    <details class="ch-box" open><summary>On this page ${icon('chevron')}</summary><ol class="toc">${toc}</ol></details>
    <details class="ch-box ch-box-mod"><summary>Module ${pad(m.n)} ${icon('chevron')}</summary><ol class="toc toc-ch">${others}</ol></details>
    <button class="btn btn-tonal btn-sm ch-done" type="button" data-mark="m${m.n}c${c.n}">${icon('check')}<span>Mark complete</span></button>
  </aside>
  <article class="ch-body" data-chapter="m${m.n}c${c.n}">
${body}
${pager}
  </article>
</div>`;
  return { html, style };
}
