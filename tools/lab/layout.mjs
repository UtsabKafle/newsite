import fs from 'node:fs';
import path from 'node:path';
import { SITE, NAV, PRODUCTS } from './data.mjs';

const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  grad: '<path d="M22 9 12 4 2 9l10 5 10-5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  layers: '<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="M2 13l10 5 10-5"/>',
  school: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M12 9v2"/>',
  cube: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
  building: '<rect x="4" y="3" width="10" height="18" rx="1"/><path d="M14 9h6v12h-6M8 7h2M8 11h2M8 15h2"/>',
  code: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  chip: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  chat: '<path d="M21 12a8.5 8.5 0 0 1-12.4 7.5L3 21l1.6-5.4A8.5 8.5 0 1 1 21 12z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3"/><path d="M7.5 15h9"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 6v12M9 9.5c0-1 1.2-1.7 3-1.7s3 .7 3 1.8-1.2 1.5-3 1.8-3 .7-3 1.8 1.2 1.8 3 1.8 3-.7 3-1.7"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  book: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5M16 11h.01M18.5 14h.01"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l3 3-3 3M13 15h4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M11 7.3 6 16.7M13 7.3l5 9.4M7.5 19h9"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
export const mark = () => '<svg viewBox="0 0 1395 1428" aria-hidden="true"><use href="#cl-mark" width="1395" height="1428"/></svg>';

const D = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../../assets/icons/logo.svg'), 'utf8').match(/ d="([^"]+)"/)[1];
const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="cl-mark" viewBox="86 70 1395 1428"><path fill="currentColor" fill-rule="evenodd" d="${D}"/></symbol></svg>`;

const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@500;600;700;800&display=swap';
const themeBoot = `(function(){var r=document.documentElement,t;try{t=localStorage.getItem('consica-theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';r.setAttribute('data-theme',t);r.classList.add(t,'js');var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'#0d1513':'#f4fbf8'})()`;

export function head({ root, title, desc, file }) {
  const url = `${SITE.url}/${file === 'index.html' ? '' : file}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f4fbf8">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:site_name" content="${SITE.name}"><meta property="og:image" content="${SITE.url}/assets/images/og-cover.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}assets/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/icons/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="${root}favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="${root}assets/icons/apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<script>${themeBoot}</script>
<link rel="stylesheet" href="${root}shared/lab/css/tokens.css">
<link rel="stylesheet" href="${root}shared/lab/css/shapes.css">
<link rel="stylesheet" href="${root}shared/lab/css/base.css">
<link rel="stylesheet" href="${root}shared/lab/css/components.css">
<link rel="stylesheet" href="${root}shared/lab/css/pages.css">
</head>`;
}

export function nav({ root, current }) {
  const home = root + 'index.html';
  const links = NAV.map((n) => ({ ...n, href: `${home}#${n.id}`, on: current === n.id }));
  return `<a class="skip" href="#main">Skip to content</a>
<header class="nav" id="top">
  <a class="brand" href="${home}" aria-label="Consica Labs home"><span class="brand-tile">${mark()}</span><span class="brand-name">Consica Labs</span></a>
  <nav class="nav-links" aria-label="Primary">${links.map((l) => `<a href="${l.href}"${l.on ? ' aria-current="page"' : ''}>${l.label}</a>`).join('')}</nav>
  <div class="nav-end">
    <button class="icon-btn theme-btn" type="button" aria-label="Toggle theme">${icon('sun', 'sun')}${icon('moon', 'moon')}</button>
    <a class="btn btn-sm" href="${home}#contact">Contact</a>
    <button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
  </div>
</header>
<div class="menu" id="menu" inert>
  <nav aria-label="Mobile">${links.map((l, i) => `<a class="m-link" style="--i:${i}"${l.on ? ' aria-current="page"' : ''} href="${l.href}">${l.label}</a>`).join('')}<a class="m-link" style="--i:${links.length}" href="${home}#contact">Contact</a></nav>
</div>`;
}

export function footer({ root }) {
  const home = root + 'index.html';
  const pr = PRODUCTS.map((p) => `<a href="${root}products/${p.file}">${p.name}</a>`).join('');
  return `<footer class="footer">
  <div class="footer-in">
    <div class="foot-brand">
      <div class="foot-word"><span class="brand-tile">${mark()}</span>Consica Labs</div>
      <a class="btn btn-tonal btn-sm" href="mailto:${SITE.email}">${icon('mail')}${SITE.email}</a>
    </div>
    <div class="foot-cols">
      <div><h4>Products</h4>${pr}</div>
      <div><h4>Company</h4><a href="${home}#vision">Philosophy</a><a href="${home}#team">Team</a><a href="${home}#lab">Lab</a><a href="${home}#careers">Careers</a><a href="${home}#contact">Contact</a></div>
      <div><h4>Academy</h4><a href="${root}products/courses/explorer-pack.html">Explorer Pack</a><a href="${root}products/courses/builder-pack.html">Builder Pack</a><a href="${root}terms-and-conditions.html">Terms and Conditions</a></div>
    </div>
    <div class="foot-base"><span>&copy; ${SITE.year} Consica Labs</span><span>${SITE.location}</span></div>
  </div>
</footer>`;
}

export function page({ file, root, title, desc, current, body }) {
  return `${head({ root, title, desc, file })}
<body>
${sprite}
${nav({ root, current })}
<main id="main">
${body}
</main>
${footer({ root })}
<script src="${root}shared/lab/js/lab.js" defer></script>
</body>
</html>
`;
}
