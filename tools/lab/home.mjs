import { PRODUCTS, SERVICES, VALUES, LAB, ROLES } from './data.mjs';
import { plate } from './layout.mjs';
import { mail, button, link, sec, headed, cards, cols, lines, goRows, people, quotes, stackRun, contact, form } from './parts.mjs';

export const productCards = (up = '') => cards(PRODUCTS.map((p) => ({ href: up + p.file, name: p.name, sum: p.blurb, art: p.plate, tone: p.tone })), { lead: true });
export const labList = () => `<div>${LAB.map(([t, tag, d]) => `<div class="wy-row duo"><div><h3>${t}</h3><small>${tag}</small></div><p>${d}</p></div>`).join('')}<div class="wy-row duo go"><h3>AI Lab</h3><div><p>Small, fast AI models for Nepali, with their demos and research.</p>${link('https://ai.consicalabs.com/', 'ai.consicalabs.com')}</div></div></div>`;

// The six products on six islands. Scrolling brings them together: "software should not be a set of isolated islands".
const hero = () => `<section class="ar" id="hero"><div class="ar-view">
  <div class="ar-words wrap"><h1>Where tomorrow gets prototyped today</h1><div><p>Software, education and SaaS in one connected ecosystem.</p><div class="acts">${button('#products', 'Explore ecosystem')}${button('#contact', 'Build with us', true)}</div></div></div>
  <div class="ar-sea">${PRODUCTS.map((p, i) => `<a class="ar-isle i${i + 1}" href="products/${p.file}">${plate('isle:' + p.plate)}<b>${p.name}</b></a>`).join('')}${[1, 2, 3, 4, 5].map((n) => `<div class="ar-span b${n}${n % 2 ? '' : ' left'}">${plate(n % 2 ? 'span:down' : 'span:up')}</div>`).join('')}</div>
</div></section>`;

export const homeBody = () => [
  hero(),
  sec(headed('Product universe', link('products/index.html', 'All products')) + productCards('products/'), { id: 'products' }),
  sec(headed('What we build', link('services.html', 'All services')) + lines(SERVICES), { id: 'services' }),
  `<section class="sec">${stackRun()}</section>`,
  sec(`<h2 class="say">Software should not be a set of isolated islands. It should be one fluid ecosystem.</h2>${cols(VALUES)}`, { id: 'vision' }),
  sec(headed('Leadership and culture', link('team.html', 'Meet the team')) + people(), { id: 'team' }),
  sec(`<div class="lab"><div><div class="head"><h2 class="h2">Innovation Lab</h2></div>${plate('telescope')}</div><div>${labList()}${link('lab.html', 'Inside the lab')}</div></div>`, { id: 'lab' }),
  sec(headed('What partners say', link('about.html', 'More about us')) + quotes(), { id: 'testimonials' }),
  sec(headed('Build the future with us', link('careers.html', 'All careers')) + goRows(ROLES.map(([t, d]) => [t, d, mail('Application: ' + t), 'Apply'])), { id: 'careers' }),
  sec(`<div class="ct"><div><div class="head"><h2 class="h2">Let's build together</h2></div>${contact()}</div>${form()}</div>`, { id: 'contact' }),
].join('\n');
