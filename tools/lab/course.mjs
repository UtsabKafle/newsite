// Academy pages: module overviews, Builder Pack modules and the chapter reader.
// Source of truth for structure: tools/lab/course.json (modules, chapters, diagrams) and builder-data.mjs.
// Chapter bodies are read from the existing chapter files and re-wrapped, so this is idempotent.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULE_ART } from './data.mjs';
import { BUILDER_COURSE, builderChapterHref, builderDiagramHref } from './builder-course.mjs';
import { icon, plate } from './layout.mjs';
import { mail, button, crumbs, intro, sec, headed, cols, numbered, set, tags, pad } from './parts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const COURSE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/lab/course.json'), 'utf8'));
const esc = (s) => s.replace(/\s+\u2014\s+/g, ', ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clean = (t) => t.replace(/\s*[\u2014|-]\s*Interactive Diagram.*$/i, '').trim();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const COURSE_CSS = ['fonts', 'site', 'course'];
export const READER_CSS = ['fonts', 'utilities', 'site', 'course'];
export const moduleHref = (m) => `products/courses/lessons/${m.dir}/${m.file}`;

const reader = (root) => `\n<script src="${root}shared/lab/js/course.js" defer></script>`;
const count = (n, one, many = one + 's') => `<span><b>${n}</b> ${n === 1 ? one : many}</span>`;
// Every module of the pack, one line that slides, with this one marked.
const rail = (list, at) => `<nav class="rail" aria-label="Modules">${list.map(([href, title], i) => (i === at ? `<span aria-current="page">${pad(i + 1)} ${title}</span>` : `<a href="${href}">${pad(i + 1)} ${title}</a>`)).join('')}</nav>`;
const pager = (prev, next, attrs = '') => `<nav class="pager" aria-label="Previous and next">
  <a href="${prev[0]}">${icon('back', 'arr back')}<span><small>${prev[2]}</small>${esc(prev[1])}</span></a>
  <a href="${next[0]}"${attrs}><span><small>${next[2]}</small>${esc(next[1])}</span>${icon('arrow', 'arr')}</a></nav>`;

const ticks = (list) => set(list.map((o) => icon('check') + `<span>${esc(o)}</span>`), { tag: 'ul', item: 'li', cls: 'ticks' });

/* ---------------- module overview ---------------- */
export function modulePage(m) {
  const root = '../../../../', i = m.n - 1, art = MODULE_ART['explorer-pack'][i];
  const diagrams = m.chapters.filter((c) => c.diagram).length + m.extras.length;
  const terms = m.chapters.reduce((a, c) => a + c.terms, 0), questions = m.chapters.reduce((a, c) => a + c.quiz, 0);
  const prev = COURSE[i - 1], next = COURSE[i + 1];
  const list = m.chapters.map((c) => `<li class="ch-row" data-ch="m${m.n}c${c.n}">
      <a class="ch-main" href="${c.file}"><span class="n">${pad(c.n)}</span><span><b>${esc(c.short || c.title)}</b><small>${esc(c.sub)}</small></span></a>
      ${c.diagram ? `<a class="ch-diagram" href="${c.diagram}/index.html" aria-label="Open the diagram for ${esc(c.short || c.title)}">${icon('network')}<span>Diagram</span></a>` : '<span></span>'}
      <span class="ch-tick" aria-label="Completed">${icon('check')}</span></li>`).join('');
  const body = [
    rail(COURSE.map((x) => [`../${x.dir}/${x.file}`, esc(x.title)]), i),
    intro({ trail: [['Academy', `${root}products/academy.html`], ['Explorer Pack', `${root}products/courses/explorer-pack.html`], [`Module ${m.n}`]], title: esc(m.title), text: esc(m.subtitle), art: art[0],
      meta: count(m.chapters.length, 'chapter') + count(diagrams, 'diagram') + count(terms, 'term') + count(questions, 'question') + `<span data-prog="m${m.n}" data-total="${m.chapters.length}"><b data-prog-n>0%</b> complete</span>`,
      acts: button(m.chapters[0].file, 'Start chapter 1', false, ` data-start="m${m.n}" data-first="${m.chapters[0].file}"`) + button('#chapters', 'All chapters', true) }),
    sec(headed('What you will learn') + `<div class="text learn">${m.paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` + ticks(m.outcomes)),
    sec(headed('Chapters') + `<ol class="ch-list">${list}</ol>`, { id: 'chapters' }),
    m.extras.length ? sec(headed('More diagrams') + `<ul class="dg-list">${m.extras.map((e) => `<li><a href="${e.dir}/index.html">${esc(clean(e.title))}${icon('arrow', 'arr')}</a></li>`).join('')}</ul>`) : '',
    m.dir === 'module9' ? sec(`<p class="ch-cross">Build a working blockchain in the <a class="link" href="../../builder/blockchain-technology.html">Builder Pack: Blockchain Technology ${icon('arrow', 'arr')}</a></p>`) : '',
    sec(pager(prev ? [`../${prev.dir}/${prev.file}`, prev.title, 'Previous module'] : [`${root}products/courses/explorer-pack.html`, 'Explorer Pack', 'All modules'], next ? [`../${next.dir}/${next.file}`, next.title, 'Next module'] : [`${root}products/courses/builder-pack.html`, 'Builder Pack', 'Next pack'])),
  ].join('\n');
  return { file: moduleHref(m), root, title: `${m.title} | Explorer Pack | Consica Academy`, desc: m.subtitle, css: COURSE_CSS, body, scripts: reader(root) };
}

/* ---------------- builder pack module ---------------- */
export function builderPage(b, i) {
  const m = BUILDER_COURSE[i], root = '../../../', art = MODULE_ART['builder-pack'][i], prev = BUILDER_COURSE[i - 1], next = BUILDER_COURSE[i + 1];
  const terms = m.chapters.reduce((a, c) => a + c.terms, 0), questions = m.chapters.reduce((a, c) => a + c.quiz, 0);
  const first = builderChapterHref(m.slug, m.chapters[0].file);
  const list = m.chapters.map((c) => `<li class="ch-row" data-ch="${m.id}c${c.n}">
      <a class="ch-main" href="${builderChapterHref(m.slug, c.file)}"><span class="n">${pad(c.n)}</span><span><b>${esc(c.short)}</b><small>${esc(c.sub)}</small></span></a>
      <a class="ch-diagram" href="${builderDiagramHref(m.slug, c.diagram)}" aria-label="Open the diagram for ${esc(c.short)}">${icon('network')}<span>Diagram</span></a>
      <span class="ch-tick" aria-label="Completed">${icon('check')}</span></li>`).join('');
  const tools = `<ul class="tags">${m.tools.map(([t, href]) => `<li>${/^https?:/.test(href) ? `<a href="${esc(href)}" rel="noopener">${esc(t)}</a>` : `<a href="${root}${esc(href)}">${esc(t)}</a>`}</li>`).join('')}</ul>`;
  const body = [
    rail(BUILDER_COURSE.map((x) => [`${x.slug}.html`, esc(x.title)]), i),
    intro({ trail: [['Academy', `${root}products/academy.html`], ['Builder Pack', '../builder-pack.html'], [`Module ${m.n}`]], title: esc(m.title), text: esc(m.blurb), art: art[0],
      meta: count(m.chapters.length, 'chapter') + count(m.chapters.length, 'diagram') + count(terms, 'term') + count(questions, 'question') + `<span data-prog="${m.id}" data-total="${m.chapters.length}"><b data-prog-n>0%</b> complete</span>`,
      acts: button(first, 'Start chapter 1', false, ` data-start="${m.id}" data-first="${first}"`) + button('#chapters', 'All chapters', true) }),
    sec(headed('What you will learn') + ticks(m.outcomes)),
    sec(headed('Chapters') + `<ol class="ch-list">${list}</ol>`, { id: 'chapters' }),
    sec(headed('Projects') + cols(m.projects.map(([t, d]) => [esc(t), esc(d)]))),
    sec(headed('Tools') + tools),
    m.slug === 'blockchain-technology' ? sec(`<p class="ch-cross">Go further with <a class="link" href="../lessons/module9/blockchain-technology.html">Explorer Module 9: Blockchain Technology ${icon('arrow', 'arr')}</a></p>`) : '',
    sec(pager(prev ? [`${prev.slug}.html`, prev.title, 'Previous module'] : ['../builder-pack.html', 'Builder Pack', 'All modules'], next ? [`${next.slug}.html`, next.title, 'Next module'] : ['../builder-pack.html', 'Builder Pack', 'All modules'])),
  ].join('\n');
  return { file: `products/courses/builder/${m.slug}.html`, root, title: `${m.title} | Builder Pack | Consica Academy`, desc: m.blurb, css: COURSE_CSS, body, scripts: reader(root) };
}

/* ---------------- chapter reader ---------------- */
const DENY = /^(?:\.static-main|\.mobile-bottom-nav|\.scrollbar-hide|\.safe-top|\.card-3d|\.lesson-heading|\.analogy-card|\.comparison-grid|\.internet-vs-web|\.vocab|\.vocab-table|\.kb-check|\.kb-answer|\.misconception-card|\.glass-panel|#mobile-drawer|#introduction \.vocab|#how-it-works \.vocab)/;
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

/* One reading order for every chapter: learn (intro → idea → how) →
   explore (diagram) → check (vocabulary … quiz … projects). Unknown
   sections sit with the idea block so chapter-specific openings such
   as "what-is" or "process" stay first. */
const ORDER = { introduction: 10, 'introduction-hook': 11, definition: 20, 'real-life-example': 21, 'internet-vs-web': 22, 'key-terms': 23, 'how-it-works': 30, 'interactive-diagram': 40, vocabulary: 50, 'fun-facts': 60, misconceptions: 61, 'common-misconceptions': 61, 'knowledge-check': 70, 'critical-thinking': 80, 'mini-projects': 90, 'teacher-notes': 100 };
function orderSections(secs) {
  secs.forEach((s, i) => { s._i = i; });
  secs.sort((a, b) => (ORDER[a.id] ?? 25) - (ORDER[b.id] ?? 25) || a._i - b._i);
}

export function chapterPage(m, c, src) {
  const root = '../../../../';
  const main = (src.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [, src])[1];
  const secs = sections(main);
  orderSections(secs);
  const navSecs = secs.filter((x) => x.id !== 'teacher-notes');
  const style = keepStyle((src.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1]);
  const prev = m.chapters[c.n - 2], next = m.chapters[c.n];
  const nextMod = COURSE[m.n], kc = secs.find((x) => x.id === 'knowledge-check'), art = MODULE_ART['explorer-pack'][m.n - 1];
  // Re-rendering an already rendered page must not wrap Teacher Notes again:
  // strip any outer <details> layers a previous run added before re-wrapping.
  const unwrapTeacherNotes = (inner) => {
    let s = inner.trim();
    while (/^<details[^>]*>\s*<summary[^>]*>[\s\S]*?<\/summary>/.test(s) && /<\/details>\s*$/.test(s)) {
      s = s.replace(/^<details[^>]*>\s*<summary[^>]*>[\s\S]*?<\/summary>/, '').replace(/<\/details>\s*$/, '').trim();
    }
    return s;
  };
  const html = `<header class="wrap ch-top">
  <div>${crumbs([['Explorer Pack', `${root}products/courses/explorer-pack.html`], [esc(m.title), m.file], [`Chapter ${c.n} of ${m.chapters.length}`]])}
    <h1>${esc(c.title)}</h1><p>${esc(c.sub)}</p>
    <div class="acts">${c.diagram ? button(`${c.diagram}/index.html`, 'Open diagram') : ''}${kc ? button('#knowledge-check', 'Take the quiz', true) : ''}</div></div>
  <div class="ch-art tone-${art[1]}">${plate(art[0])}</div>
</header>
<div class="wrap read ch-read">
  <aside class="side" aria-label="Chapter tools">
    <nav class="index" aria-label="On this page">${navSecs.map((x) => `<a href="#${x.id}">${esc(x.title)}</a>`).join('')}</nav>
    <details class="ch-all"><summary>All chapters ${icon('chevron')}</summary><ol>${m.chapters.map((x) => `<li><a href="${x.file}"${x.n === c.n ? ' aria-current="page"' : ''} data-ch="m${m.n}c${x.n}"><span>${pad(x.n)}</span>${esc(x.short || x.title)}<i class="tick">${icon('check')}</i></a></li>`).join('')}</ol></details>
    <button class="button quiet ch-done" type="button" data-mark="m${m.n}c${c.n}">${icon('check')}<span>Mark complete</span></button>
  </aside>
  <article class="ch-body" data-chapter="m${m.n}c${c.n}">
${secs.map((x) => x.id === 'teacher-notes'
    ? `<section class="ch-sec ch-tn" id="${x.id}"><details><summary>Teacher notes ${icon('chevron')}</summary>${unwrapTeacherNotes(x.inner)}</details></section>`
    : `<section class="ch-sec" id="${x.id}">${x.inner}</section>`).join('\n')}
${pager(prev ? [prev.file, prev.short || prev.title, 'Previous'] : [m.file, m.title, 'Module'], next ? [next.file, next.short || next.title, 'Next'] : nextMod ? [`../${nextMod.dir}/${nextMod.file}`, nextMod.title, 'Next module'] : [`${root}products/courses/builder-pack.html`, 'Builder Pack', 'Next pack'], ` data-complete="m${m.n}c${c.n}"`)}
  </article>
</div>`;
  return { html, style };
}
