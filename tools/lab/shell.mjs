// Site shell: top app bar with mega menu, mobile bottom sheet, footer. Used by every generated page.
import { SITE, NAV, PRODUCTS, CATEGORY } from './data.mjs';
import { icon, mark } from './icons.mjs';

const shapes = ['cookie', 'flower', 'sunny', 'clover', 'burst', 'pebble'];
const tones = ['azure', 'sky', 'aqua', 'cobalt', 'azure', 'sky'];

export function nav({ root, file }) {
  const u = (p) => root + p;
  const on = (p) => file === p;
  const cur = (p) => (on(p) ? ' aria-current="page"' : '');
  const inProducts = file.startsWith('products/') && !file.startsWith('products/academy') && !file.startsWith('products/courses/');
  const academyOn = file === 'products/academy.html' || file.startsWith('products/courses/');
  const inCompany = NAV.company.items.some(([, p]) => p === file);

  const productRows = PRODUCTS.map((p, i) => `<a class="mm-row" href="${u('products/' + p.file)}"${cur('products/' + p.file)}>
        <span class="ico shp shp-${shapes[i]} t-${tones[i]}">${icon(p.icon)}</span>
        <span class="mm-text"><b>${p.name}</b><i>${CATEGORY[p.slug]}</i></span></a>`).join('');

  const companyRows = NAV.company.items.map(([label, p, ic], i) => `<a class="mm-row" href="${u(p)}"${cur(p)}>
        <span class="ico shp shp-${shapes[(i + 2) % 6]} t-${tones[(i + 1) % 6]}">${icon(ic)}</span>
        <span class="mm-text"><b>${label}</b></span></a>`).join('');

  const sheetLinks = (items) => items.map(([label, p, ic]) => `<a class="sh-link" href="${u(p)}"${cur(p)}>${icon(ic)}<span>${label}</span></a>`).join('');

  return `<a class="skip" href="#main">Skip to content</a>
<header class="bar" id="top">
  <div class="bar-in">
    <a class="brand" href="${u('index.html')}" aria-label="Consica Labs home"><span class="brand-tile">${mark()}</span><span class="brand-name">Consica Labs</span></a>
    <nav class="bar-nav" aria-label="Primary">
      <div class="dd">
        <button class="dd-btn${inProducts ? ' is-on' : ''}" type="button" aria-expanded="false" aria-controls="mm-products">Products ${icon('chevron')}</button>
      </div>
      <a class="bar-link${academyOn ? ' is-on' : ''}" href="${u('products/academy.html')}"${academyOn ? ' aria-current="page"' : ''}>Academy</a>
      <a class="bar-link${on('services.html') ? ' is-on' : ''}" href="${u('services.html')}"${cur('services.html')}>Services</a>
      <div class="dd">
        <button class="dd-btn${inCompany ? ' is-on' : ''}" type="button" aria-expanded="false" aria-controls="mm-company">Company ${icon('chevron')}</button>
      </div>
    </nav>
    <div class="bar-end">
      <button class="icon-btn theme-btn" type="button" aria-label="Toggle theme">${icon('sun', 'sun')}${icon('moon', 'moon')}</button>
      <a class="btn btn-sm bar-cta" href="${u('contact.html')}">Contact us</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="sheet">${icon('menu')}<span>Menu</span></button>
    </div>
  </div>
  <i class="bar-prog" aria-hidden="true"></i>
  <div class="mega" id="mm-products" hidden>
    <div class="mega-in">
      <div class="mm-grid">${productRows}</div>
      <aside class="mm-feature">
        <h3>Consica Academy</h3>
        <div class="mm-chips">
          <a class="chip" href="${u('products/courses/explorer-pack.html')}">Explorer Pack</a>
          <a class="chip" href="${u('products/courses/builder-pack.html')}">Builder Pack</a>
          <a class="chip" href="${u('tools/index.html')}">Tools</a>
        </div>
        <a class="btn btn-sm mm-all" href="${u(NAV.products.all[0])}">${NAV.products.all[1]} ${icon('arrow')}</a>
      </aside>
    </div>
  </div>
  <div class="mega mega-sm" id="mm-company" hidden>
    <div class="mega-in"><div class="mm-grid mm-grid-sm">${companyRows}</div></div>
  </div>
</header>
<div class="scrim"></div>
<div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-label="Menu" inert>
  <div class="sheet-grab" aria-hidden="true"></div>
  <div class="sheet-body">
    <details class="sh-group"${inProducts ? ' open' : ''}><summary>Products ${icon('chevron')}</summary>
      <div class="sh-list">${PRODUCTS.map((p) => `<a class="sh-link" href="${u('products/' + p.file)}"${cur('products/' + p.file)}>${icon(p.icon)}<span>${p.name}</span></a>`).join('')}<a class="sh-link" href="${u(NAV.products.all[0])}">${icon('arrow')}<span>${NAV.products.all[1]}</span></a></div>
    </details>
    <a class="sh-top" href="${u('products/academy.html')}">Academy</a>
    <a class="sh-top" href="${u('services.html')}">Services</a>
    <details class="sh-group"${inCompany ? ' open' : ''}><summary>Company ${icon('chevron')}</summary>
      <div class="sh-list">${sheetLinks(NAV.company.items)}</div>
    </details>
  </div>
  <div class="sheet-foot"><a class="btn" href="${u('contact.html')}">Contact us ${icon('arrow')}</a><button class="icon-btn theme-btn" type="button" aria-label="Toggle theme">${icon('sun', 'sun')}${icon('moon', 'moon')}</button></div>
</div>`;
}

export function footer({ root }) {
  const u = (p) => root + p;
  const col = (title, links) => `<div><h4>${title}</h4>${links.map(([l, p]) => `<a href="${u(p)}">${l}</a>`).join('')}</div>`;
  return `<footer class="footer">
  <div class="footer-in">
    <div class="foot-top">
      <a class="foot-word" href="${u('index.html')}"><span class="brand-tile">${mark()}</span>Consica Labs</a>
      <a class="btn btn-foot" href="mailto:${SITE.email}">${icon('mail')}${SITE.email}</a>
    </div>
    <div class="foot-cols">
      ${col('Products', PRODUCTS.map((p) => [p.name, 'products/' + p.file]))}
      ${col('Academy', [['Explorer Pack', 'products/courses/explorer-pack.html'], ['Builder Pack', 'products/courses/builder-pack.html'], ['Tools', 'tools/index.html'], ['Services', 'services.html']])}
      ${col('Company', [['About', 'about.html'], ['Team', 'team.html'], ['Innovation Lab', 'lab.html'], ['Careers', 'careers.html'], ['Contact', 'contact.html']])}
      ${col('Legal', [['Terms and Conditions', 'terms-and-conditions.html'], ['Privacy', 'privacy.html']])}
    </div>
    <div class="foot-base"><span>&copy; ${SITE.year} Consica Labs</span><span>${SITE.location}</span></div>
  </div>
</footer>`;
}
