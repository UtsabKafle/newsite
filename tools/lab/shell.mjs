// Site shell: header with its two menus, search and theme, the phone menu, and the footer. Used by every generated page.
import fs from 'node:fs';
import { SITE, NAV, PRODUCTS, CATEGORY } from './data.mjs';
import { icon, mark, wordmark } from './icons.mjs';

const lettering = fs.readFileSync(new URL('./svg/footer-lettering.svg', import.meta.url), 'utf8').trim();
const modes = (id) => `<div class="seg" role="radiogroup" aria-label="Theme"${id ? ` id="${id}"` : ''}><button type="button" role="radio" aria-checked="true" data-mode="light">Light</button><button type="button" role="radio" aria-checked="false" data-mode="dark">Dark</button></div>`;
const brand = (href) => `<a class="brand" href="${href}" aria-label="Consica Labs home">${mark()}<span class="brand-word">${wordmark}<span>labs</span></span></a>`;

export function nav({ root, file }) {
  const u = (p) => (/^https?:/.test(p) ? p : root + p);
  const cur = (p) => (file === p ? ' aria-current="page"' : '');
  const inAcademy = file === 'products/academy.html' || file.startsWith('products/courses/') || file.startsWith('tools/');
  const inProducts = file.startsWith('products/') && !inAcademy;
  const inCompany = NAV.company.items.some(([, p]) => p === file) && file !== 'contact.html';
  const pack = [['Explorer Pack', 'products/courses/explorer-pack.html'], ['Builder Pack', 'products/courses/builder-pack.html'], ['Tools', 'tools/index.html'], ['All products', 'products/index.html']];
  const link = ([label, p]) => `<a href="${u(p)}"${cur(p)}>${label}</a>`;
  return `<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <div class="bar-in">
    ${brand(u('index.html'))}
    <nav class="bar-nav" aria-label="Main">
      <button class="nl${inProducts ? ' is-on' : ''}" type="button" aria-expanded="false" aria-controls="drop-products">Products ${icon('chevron')}</button>
      <a class="nl${inAcademy ? ' is-on' : ''}" href="${u('products/academy.html')}"${cur('products/academy.html')}>Academy</a>
      <a class="nl" href="${u('services.html')}"${cur('services.html')}>Services</a>
      <button class="nl${inCompany ? ' is-on' : ''}" type="button" aria-expanded="false" aria-controls="drop-company">Company ${icon('chevron')}</button>
      <a class="nl" href="${u('contact.html')}"${cur('contact.html')}>Contact</a>
    </nav>
    <div class="bar-end">
      <div class="find" role="search"><div class="find-box"><input type="search" autocomplete="off" aria-label="Search the site" placeholder="Search" tabindex="-1"><button class="ico" type="button" aria-label="Search" aria-expanded="false">${icon('search')}</button></div><div class="find-res" hidden></div></div>
      <button class="ico theme-toggle" type="button" aria-label="Switch theme"><span class="th th-sun">${icon('sun')}</span><span class="th th-moon">${icon('moon')}</span></button>
      <details class="menu"><summary class="ico" aria-label="Open menu">${icon('menu', 'm-open')}${icon('close', 'm-close')}</summary>
        <div class="menu-in"><nav aria-label="Menu">
          <details${inProducts ? ' open' : ''}><summary>Products ${icon('chevron')}</summary><div>${PRODUCTS.map((p) => link([p.name, 'products/' + p.file])).join('')}${link(pack[3])}</div></details>
          ${link(['Academy', 'products/academy.html'])}
          ${link(['Services', 'services.html'])}
          <details${inCompany ? ' open' : ''}><summary>Company ${icon('chevron')}</summary><div>${NAV.company.items.filter(([, p]) => p !== 'contact.html').map(link).join('')}</div></details>
          ${link(['Contact', 'contact.html'])}
        </nav><div class="menu-end">Appearance ${modes()}</div></div>
      </details>
    </div>
  </div>
  <div class="drop" id="drop-products" hidden><div class="drop-grid">${PRODUCTS.map((p) => `<a href="${u('products/' + p.file)}"${cur('products/' + p.file)}>${p.name}<small>${CATEGORY[p.slug]}</small></a>`).join('')}</div><div class="drop-foot">${pack.map(link).join('')}</div></div>
  <div class="drop" id="drop-company" hidden><div class="drop-grid one">${NAV.company.items.filter(([, p]) => p !== 'contact.html').map(link).join('')}</div></div>
</header>`;
}

export function footer({ root }) {
  const u = (p) => (/^https?:/.test(p) ? p : root + p);
  const col = (title, links) => `<div><h2>${title}</h2>${links.map(([l, p]) => `<a href="${u(p)}">${l}</a>`).join('')}</div>`;
  return `<footer class="foot">
  <div class="wrap">
    <div class="foot-top">
      <div class="foot-me">${brand(u('index.html'))}<a href="mailto:${SITE.email}">${SITE.email}</a>${modes()}</div>
      <div class="foot-cols">
        ${col('Products', PRODUCTS.map((p) => [p.name, 'products/' + p.file]))}
        ${col('Academy', [['Explorer Pack', 'products/courses/explorer-pack.html'], ['Builder Pack', 'products/courses/builder-pack.html'], ['Tools', 'tools/index.html'], ['Services', 'services.html']])}
        ${col('Company', NAV.company.items)}
        ${col('Legal', [['Terms and Conditions', 'terms-and-conditions.html'], ['Privacy', 'privacy.html']])}
      </div>
    </div>
    <div class="foot-base"><span>&copy; ${SITE.year} Consica Labs</span><span>${SITE.location}</span></div>
  </div>
  <div class="foot-word">${lettering}</div>
</footer>`;
}
