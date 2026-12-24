import fs from 'node:fs';
import { PRODUCTS, ACADEMY, PACKS, MODULE_ART, TOOLS } from './data.mjs';
import { mail, button, link, intro, sec, headed, cards, cols, numbered, rows, pair, closing } from './parts.mjs';

const productCard = (p) => ({ href: p.file, name: p.name, sum: p.blurb, art: p.plate, tone: p.tone });

export function productPage(p) {
  const others = PRODUCTS.filter((x) => x.slug !== p.slug && x.slug !== 'academy').slice(0, 2);
  const body = [
    intro({ trail: [['Products', 'index.html'], [p.name]], title: p.name, text: `${p.title}. ${p.lede}`, art: p.plate, acts: button(mail('Demo request: ' + p.name), 'Request a demo') + button('index.html', 'View all products', true) }),
    p.features.length ? sec(cols(p.features)) : '',
    sec(headed('Related products') + cards(others.map(productCard), { half: true })),
  ].join('\n');
  return { file: `products/${p.file}`, root: '../', title: `${p.name} | Consica Labs`, desc: p.lede, body };
}

export function academyPage() {
  const p = PRODUCTS[0], A = ACADEMY;
  const art = Object.fromEntries(TOOLS.map((t) => [t[0], [t[4], t[5]]]));
  const body = [
    intro({ trail: [['Products', 'index.html'], [p.name]], title: p.name, text: `${p.title}. ${p.lede}`, art: p.plate, acts: button('#packs', 'Tech packs') + button(mail('Demo request: Consica Academy'), 'Request a demo', true) }),
    sec(headed('Structured tech packs') + cards(A.packs.map(([slug, n, cls, lvl, mods, d, a, tone]) => ({ href: `courses/${slug}.html`, name: n, kind: `${cls}, ${lvl}, ${mods}`, sum: d, art: a, tone })), { half: true }), { id: 'packs' }),
    sec(headed('Learning paths for every stage') + cols(A.paths.map(([c, t, d]) => [t, d, c]))),
    sec(headed('Empowering critical minds') + cols(A.values)),
    sec(pair('Building confident builders', rows(A.builders))),
    sec(headed('Interactive tools and playgrounds', link('../tools/index.html', 'All tools')) + cards(A.tools.map(([n, kind, d, href]) => ({ href: `../${href}`, name: n, kind, sum: d, art: art[n][0], tone: art[n][1] })), { four: true })),
    sec(pair('Empower the educators', rows(A.educators))),
    sec(pair('Free learning resources', `<ul class="cols">${A.free.map((f) => `<li><h3 class="h3">${f}</h3></li>`).join('')}</ul>`)),
    sec(headed('Related products') + cards(PRODUCTS.filter((x) => ['lms', 'school-systems'].includes(x.slug)).map(productCard), { half: true })),
  ].join('\n');
  return { file: 'products/academy.html', root: '../', title: 'Consica Academy | Consica Labs', desc: p.lede, body };
}

export function packPage(slug) {
  const k = PACKS[slug], other = PACKS[k.other], art = MODULE_ART[slug];
  const body = [
    intro({ trail: [['Academy', '../academy.html'], [k.name]], title: k.name, text: `${k.title}. ${k.lede}`, art: k.plate, meta: [k.cls, k.level, k.count, k.extra].filter(Boolean).map((c) => `<span>${c}</span>`).join(''), acts: button(mail('Syllabus request: ' + k.name), 'Request full syllabus') + button(`${k.other}.html`, `See ${other.name}`, true) }),
    sec(headed('Modules') + cards(k.modules.map(([t, d, href], i) => ({ href, name: t, kind: `Module ${i + 1}`, sum: d, art: art[i][0], tone: art[i][1] })), { lead: true })),
    sec(cols(k.approach)),
    sec(headed(k.projectsTitle) + numbered(k.projects)),
    closing(`Bring the ${k.name} to your school`, button(mail('Syllabus request: ' + k.name), 'Request syllabus') + button(`${k.other}.html`, `See ${other.name}`, true)),
  ].join('\n');
  return { file: `products/courses/${slug}.html`, root: '../../', title: `${k.name} | Consica Academy`, desc: k.lede, body };
}

// A long page: its index on the left, the text on the right.
export const reading = (parts) => sec(`<div class="read"><aside class="side"><nav class="index" aria-label="On this page">${parts.map(([id, h]) => `<a href="#${id}">${h}</a>`).join('')}</nav></aside><div class="prose text">${parts.map(([id, h, html]) => `<section id="${id}"><h2>${h}</h2>${html}</section>`).join('')}</div></div>`);

export function termsPage() {
  const t = JSON.parse(fs.readFileSync(new URL('./terms.json', import.meta.url), 'utf8'));
  const body = intro({ title: 'Terms and Conditions', text: t.intro, meta: `<span>Last updated: ${t.updated}</span>`, art: 'scales' }) + reading(t.sections.map((s) => [s.id, s.h, s.html]));
  return { file: 'terms-and-conditions.html', root: '', title: 'Terms and Conditions | Consica Labs', desc: 'Terms and Conditions for Consica Labs websites, platforms and services.', body };
}

export function notFoundPage() {
  const body = intro({ title: 'Page not found', art: 'boat', acts: button('index.html', 'Back home') }).replace('class="intro wrap"', 'class="intro wrap away"').replace('class="plate"', 'class="plate low"');
  return { file: '404.html', root: '', title: 'Page not found | Consica Labs', desc: 'This page does not exist.', body };
}
