import { PRODUCTS, SERVICES } from './data.mjs';
import { plate } from './layout.mjs';
import { button, link, sec, headed, cards, lines, models, people, stackRun, contact, form } from './parts.mjs';

export const productCards = (up = '') => cards(PRODUCTS.map((p) => ({ href: up + p.file, name: p.name, sum: p.blurb, art: p.plate, tone: p.tone })), { lead: true });

// The six products on six islands. Scrolling brings them together: "software should not be a set of isolated islands".
const hero = () => `<section class="ar" id="hero"><div class="ar-view">
  <div class="ar-words wrap"><h1>Where tomorrow gets prototyped today</h1><div><p>Software, education and SaaS in one connected ecosystem.</p><div class="acts">${button('#products', 'See products')}${button('#contact', 'Build with us', true)}</div></div></div>
  <div class="ar-sea">${PRODUCTS.map((p, i) => `<a class="ar-isle i${i + 1}" href="products/${p.file}">${plate('isle:' + p.plate)}<b>${p.name}</b></a>`).join('')}${[1, 2, 3, 4, 5].map((n) => `<div class="ar-span b${n}${n % 2 ? '' : ' left'}">${plate(n % 2 ? 'span:down' : 'span:up')}</div>`).join('')}</div>
</div></section>`;

export const homeBody = () => [
  hero(),
  sec(headed('Products', link('products/index.html', 'All products')) + productCards('products/'), { id: 'products' }),
  sec(headed('What we build', link('services.html', 'All services')) + lines(SERVICES), { id: 'services' }),
  `<section class="sec">${stackRun()}</section>`,
  sec(`<div class="lab"><div><h2 class="h2">AI Lab</h2><p>Small models for Nepali that run on your own device.</p>${link('https://ai.consicalabs.com/', 'ai.consicalabs.com')}${plate('telescope')}</div>${models()}</div>`, { id: 'lab' }),
  sec(headed('Team', link('about.html', 'About us')) + people(), { id: 'team' }),
  sec(`<div class="ct"><div><div class="head"><h2 class="h2">Contact</h2></div>${contact()}</div>${form()}</div>`, { id: 'contact' }),
].join('\n');
