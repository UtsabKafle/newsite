// The parts pages are put together from. Each one is drawn by shared/lab/css/site.css.
import fs from 'node:fs';
import { SITE, TEAM, STACK, MODELS, AI } from './data.mjs';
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

// Tiles that share one rounded outline and never leave a hole: each row divides the full width.
const perRow = (n) => (n < 5 ? [n] : n === 5 ? [3, 2] : n === 6 ? [3, 3] : n % 4 === 1 ? [...Array((n - 9) / 4).fill(4), 3, 3, 3] : n % 4 === 2 ? [...Array((n - 6) / 4).fill(4), 3, 3] : [...Array((n - n % 4) / 4).fill(4), ...(n % 4 ? [3] : [])]);
export const spans = (n) => perRow(n).flatMap((k) => Array(k).fill(12 / k));
export const set = (list, { tag = 'div', item = 'div', cls = '' } = {}) => { const w = spans(list.length); return `<${tag} class="set${cls ? ' ' + cls : ''}">${list.map((x, i) => `<${item} class="t${w[i]}">${x}</${item}>`).join('')}</${tag}>`; };
export const cols = (list) => set(list.map(([t, d]) => `<h3 class="h3">${t}</h3><p>${d}</p>`));
export const numbered = (list) => set(list.map(([t, d], i) => `<span class="n">${i + 1}</span><h3 class="h3">${t}</h3><p>${d}</p>`), { tag: 'ol', item: 'li', cls: 'count' });
export const tags = (list) => `<ul class="tags">${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;
export const models = () => cards(MODELS.map((m) => ({ href: AI + m.href, name: m.name, kind: m.kind, sum: m.sum, art: m.plate, tone: m.tone })), { four: true });
export const lines = (list) => `<div class="pg-rows">${list.map(([t, d, art, tone]) => `<div class="pg-row tone-${tone}"><div class="pg-line"><h3>${t}</h3><p class="pg-sum"><span>${d}</span></p></div><div class="pg-pic">${plate(art, { rest: true })}</div></div>`).join('')}</div>`;
export const closing = (title, acts) => sec(`<div class="end"><h2 class="h2">${title}</h2><div class="acts">${acts}</div></div>`);

// Every release as a ball drawn to scale: its area is the size of its file.
const TONE = { 'Text to speech': 'pink', 'Speech to text': 'amber', 'Image to text': 'blue', 'Text to text': 'green' };
const kb = (f) => parseFloat(f) * (/MB/.test(f) ? 1024 : 1);
export function balls(list) {
  const top = Math.max(...list.map((r) => kb(r[3]))), kinds = [...new Set(list.map((r) => r[1]))];
  return `<div class="bl">${kinds.map((k) => { const of = list.filter((r) => r[1] === k).sort((a, b) => kb(b[3]) - kb(a[3])); return `<section class="bl-set n${of.length} tone-${TONE[k]}"><h3>${k}</h3><ul>${of.map(([n, , p, f]) => `<li><div class="bl-air"><i class="ball" style="width:${(Math.sqrt(kb(f) / top) * 100).toFixed(1)}%"></i></div><b>${n}</b><span>${f}</span><span>${p} params</span></li>`).join('')}</ul></section>`; }).join('')}</div>`;
}

const shapes = JSON.parse(fs.readFileSync(new URL('./svg/shapes.json', import.meta.url), 'utf8'));
const looks = [['m3-sunny', 'blue', '50% 0'], ['m3-clover8', 'pink', '50% 22%'], ['m3-squircle', 'green', '50% 40%'], ['m3-cookie6', 'amber', '50% 22%']];
export const people = () => {
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${looks.map(([s]) => `<clipPath id="${s}" clipPathUnits="objectBoundingBox"><path d="${shapes[s]}"/></clipPath>`).join('')}</defs></svg>`;
  const groups = [];
  TEAM.forEach(([n, r, img, dept = 'Team', role = ''], i) => {
    let g = groups.find((x) => x.name === dept);
    if (!g) { g = { name: dept, members: [] }; groups.push(g); }
    g.members.push({ n, r, img, role, look: looks[i % looks.length] });
  });
  const card = ({ n, r, img, role, look }) => `<li class="pp tone-${look[1]}"><div class="pp-pic"><svg class="pp-back" viewBox="0 0 1 1" aria-hidden="true"><path d="${shapes[look[0]]}"/></svg><img src="assets/images/team/${img}.jpg" alt="${n}" width="560" height="560" loading="lazy" decoding="async" style="clip-path:url(#${look[0]});--at:${look[2]}"></div><h3 class="h3">${n}</h3><p class="pp-title">${r}</p>${role ? `<p class="pp-role">${role}</p>` : ''}</li>`;
  return `${defs}<div class="depts">${groups.map((g) => `<section class="dept" aria-label="${g.name}" style="--cols:${g.members.length}"><div class="dept-head"><h3 class="h3">${g.name}</h3><span class="dept-n">${g.members.length} ${g.members.length === 1 ? 'person' : 'people'}</span></div><ul class="pp-row">${g.members.map(card).join('')}</ul></section>`).join('')}</div>`;
};

const LOGO = { 'Node.js': 'nodejs' };
const logo = (n) => { const f = LOGO[n] || n.toLowerCase(), one = (x, c) => `<img class="lg-i ${c}" src="assets/logos/${x}.svg" alt="" width="26" height="26" loading="lazy">`; return `<li>${one(f, 'l')}${one(f + '-dark', 'd')}${n}</li>`; };
export const stackRun = () => `<div class="stack"><div class="stack-run"><ul aria-label="What we build with">${STACK.map(logo).join('')}</ul><ul aria-hidden="true">${STACK.map(logo).join('')}</ul></div></div>`;
export const stackGrid = () => `<ul class="tags logos">${STACK.map(logo).join('')}</ul>`;

export const contact = () => {
  const wa = SITE.whatsapp.replace(/^0+/, '');
  const waDisplay = '+977 ' + wa.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
  return `<div class="ct-list">
    <div><span>Location</span><b>${SITE.location}</b></div>
    <a href="https://wa.me/977${wa}" rel="noopener"><span>WhatsApp</span><b>${waDisplay}</b></a>
    <a href="mailto:${SITE.email}"><span>Email</span><b>${SITE.email}</b></a>
  </div>`;
};
export const form = () => `<form class="form two" id="contact-form" novalidate aria-label="Send a message">
    <div class="head form-head"><h2 class="h2">Send a message</h2></div>
    <label class="field half" for="name">Name<input id="name" name="name" type="text" autocomplete="name" required aria-describedby="name-err"><span class="field-err" id="name-err" role="alert"></span></label>
    <label class="field half" for="email">Email<input id="email" name="email" type="email" autocomplete="email" required aria-describedby="email-err"><span class="field-err" id="email-err" role="alert"></span></label>
    <label class="field" for="subject">Subject<input id="subject" name="subject" type="text" autocomplete="off"></label>
    <label class="field" for="message">Message<textarea id="message" name="message" rows="5" required aria-describedby="message-err"></textarea><span class="field-err" id="message-err" role="alert"></span></label>
    <div class="form-foot">
      <button class="button" type="submit">Send message ${icon('arrow', 'arr')}</button>
      <p class="note" id="form-note" role="status" aria-live="polite"></p>
    </div>
  </form>`;
