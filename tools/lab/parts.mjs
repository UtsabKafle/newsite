// The parts pages are put together from. Each one is drawn by shared/lab/css/site.css.
import fs from 'node:fs';
import { SITE, TEAM, QUOTES, STACK } from './data.mjs';
import { icon, plate } from './layout.mjs';

export const mail = (subject) => `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
export const pad = (n) => String(n).padStart(2, '0');
export const button = (href, label, quiet = false, attrs = '') => `<a class="button${quiet ? ' quiet' : ''}" href="${href}"${attrs}>${label}${quiet ? '' : ' ' + icon('arrow', 'arr')}</a>`;
export const link = (href, label) => `<a class="link" href="${href}">${label} ${icon('arrow', 'arr')}</a>`;
export const crumbs = (items) => `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([label, href]) => (href ? `<a href="${href}">${label}</a>` : `<span aria-current="page">${label}</span>`)).join(icon('chevron'))}</nav>`;

// The opening of a page: its name, one line, what to do, and its own drawing.
export const intro = ({ title, text = '', art, acts = '', trail = '', meta = '' }) => `<section class="intro wrap"><div class="intro-words">${trail ? crumbs(trail) : ''}<h1>${title}</h1>${text ? `<p>${text}</p>` : ''}${meta ? `<div class="meta">${meta}</div>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</div>${plate(art)}</section>`;
export const sec = (inner, { id = '', cls = '' } = {}) => `<section class="sec wrap${cls ? ' ' + cls : ''}"${id ? ` id="${id}"` : ''}>${inner}</section>`;
export const headed = (title, more = '') => `<div class="head"><h2 class="h2">${title}</h2>${more}</div>`;

// Cards. `c`: { href, name, sum, kind, art, tone }. With a lead, the first card takes the whole row.
export function cards(list, { lead = false, half = false, four = false } = {}) {
  const rest = lead ? list.length - 1 : list.length, over = rest % 3, wide = over === 1 ? (rest === 1 ? 0 : 4) : over === 2 ? 2 : 0;
  return `<div class="mc-grid${four ? ' four' : ''}">${list.map((c, i) => {
    const first = lead && i === 0, last = i === list.length - 1;
    const cls = ['mc', `tone-${c.tone}`, first ? 'lead' : !four && (half || list.length - i <= wide) ? 'half' : '', last && rest % 2 === 1 ? 'last-odd' : ''].filter(Boolean).join(' ');
    return `<article class="${cls}"><div class="mc-words">${c.kind ? `<p class="mc-kind">${c.kind}</p>` : ''}<h3><a href="${c.href}">${c.name}</a></h3>${c.sum ? `<p class="mc-sum">${c.sum}</p>` : ''}</div>${plate(c.art, { rest: !first })}</article>`;
  }).join('')}</div>`;
}

// Short facts side by side. `kind` sits above the name; `n` numbers a list that is a sequence.
export const cols = (list) => `<div class="cols">${list.map(([t, d, kind]) => `<div>${kind ? `<span class="kind">${kind}</span>` : ''}<h3 class="h3">${t}</h3><p>${d}</p></div>`).join('')}</div>`;
export const numbered = (list) => `<ol class="cols two">${list.map(([t, d], i) => `<li><span class="n">${i + 1}</span><h3 class="h3">${t}</h3><p>${d}</p></li>`).join('')}</ol>`;
export const rows = (list) => `<div>${list.map(([t, d]) => `<div class="wy-row duo"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`;
export const goRows = (list) => `<div>${list.map(([t, d, href, label]) => `<div class="wy-row go"><h3>${t}</h3><p>${d}</p><a class="link" href="${href}">${label} ${icon('arrow', 'arr')}</a></div>`).join('')}</div>`;
export const lines = (list) => `<div class="pg-rows">${list.map(([t, d, art, tone]) => `<div class="pg-row tone-${tone}"><div class="pg-line"><h3>${t}</h3><p class="pg-sum"><span>${d}</span></p></div><div class="pg-pic">${plate(art, { rest: true })}</div></div>`).join('')}</div>`;
export const pair = (title, inner) => `<div class="pair"><h2 class="h2">${title}</h2>${inner}</div>`;
export const closing = (title, acts) => sec(`<div class="pair rule"><h2 class="h2">${title}</h2><div class="acts">${acts}</div></div>`);

const shapes = JSON.parse(fs.readFileSync(new URL('./svg/shapes.json', import.meta.url), 'utf8'));
const looks = [['m3-sunny', 'blue', '50% 0'], ['m3-clover8', 'pink', '50% 22%'], ['m3-squircle', 'green', '50% 40%'], ['m3-cookie6', 'amber', '50% 22%']];
export const people = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${looks.map(([s]) => `<clipPath id="${s}" clipPathUnits="objectBoundingBox"><path d="${shapes[s]}"/></clipPath>`).join('')}</defs></svg>
<ul class="pp-row">${TEAM.map(([n, r, img], i) => `<li class="pp tone-${looks[i][1]}"><div class="pp-pic"><svg class="pp-back" viewBox="0 0 1 1" aria-hidden="true"><path d="${shapes[looks[i][0]]}"/></svg><img src="assets/images/team/${img}.jpg" alt="${n}" width="560" height="560" loading="lazy" decoding="async" style="clip-path:url(#${looks[i][0]});--at:${looks[i][2]}"></div><h3 class="h3">${n}</h3><p>${r}</p></li>`).join('')}</ul>`;

export const quotes = () => `<div class="qt"><div class="qt-list" role="tablist" aria-label="Partners">${QUOTES.map(([, n], i) => `<button type="button" role="tab" id="qt-${i}" aria-controls="qs-${i}">${n}</button>`).join('')}</div><div class="qt-all">${QUOTES.map(([q, n, r], i) => `<figure id="qs-${i}" role="tabpanel" aria-labelledby="qt-${i}"><blockquote>${q}</blockquote><figcaption><b>${n}</b>, ${r}</figcaption></figure>`).join('')}</div></div>`;

const LOGO = { 'Node.js': 'nodejs' };
const logo = (n) => { const f = LOGO[n] || n.toLowerCase(), one = (x, c) => `<img class="lg-i ${c}" src="assets/logos/${x}.svg" alt="" width="26" height="26" loading="lazy">`; return `<li>${one(f, 'l')}${one(f + '-dark', 'd')}${n}</li>`; };
export const stackRun = () => `<div class="stack"><div class="stack-run"><ul aria-label="What we build with">${STACK.map(logo).join('')}</ul><ul aria-hidden="true">${STACK.map(logo).join('')}</ul></div></div>`;
export const stackGrid = () => `<ul class="logos">${STACK.map(logo).join('')}</ul>`;

export const contact = () => `<div class="ct-list">
    <div><span>Location</span><b>${SITE.location}</b></div>
    <a href="https://wa.me/977${SITE.whatsapp.replace(/^0+/, '')}"><span>WhatsApp</span><b>${SITE.whatsapp}</b></a>
    <a href="mailto:${SITE.email}"><span>Email</span><b>${SITE.email}</b></a>
  </div>`;
export const form = () => `<form class="form two" id="contact-form" novalidate aria-label="Send a message">
    <label class="field half">Name<input id="name" name="name" type="text" autocomplete="name" required></label>
    <label class="field half">Email<input id="email" name="email" type="email" autocomplete="email" required></label>
    <label class="field">Message<textarea id="message" name="message" rows="4" required></textarea></label>
    <button class="button" type="submit">Send message ${icon('arrow', 'arr')}</button>
    <p class="note" id="form-note" role="status" aria-live="polite"></p>
  </form>`;
