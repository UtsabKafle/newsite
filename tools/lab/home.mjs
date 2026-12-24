import { PRODUCTS, SERVICES, AI_CARD } from './data.mjs';
import { plate } from './layout.mjs';
import { button, link, sec, headed, cards, lines, models, people, stackRun, contact, form } from './parts.mjs';

const card = (up) => (p) => ({ href: up + p.file, name: p.name, sum: p.blurb, art: p.plate, tone: p.tone });
// Our own products, then the systems we build for others. `up` leads to products/, `root` to the front.
export const productCards = (up, root) => { const own = PRODUCTS.filter((p) => p.own).map(card(up)); return cards([own[0], { href: root + 'lab.html', ...AI_CARD }, ...own.slice(1)], { lead: true }); };
export const systemCards = (up) => cards(PRODUCTS.filter((p) => !p.own).map(card(up)));

// Seven islands, joined by bridges. The names under them light the islands up, and the other way round.
const SEA = [['school-systems', 'a'], ['enterprise', 'b'], ['academy', 'd'], ['nebians', 'e'], ['ai-systems', 'g'], ['saas-tools', 'c'], ['lms', 'f']];
const SPAN = { ab: 'down', da: 'up', eb: 'up', de: 'down', bc: 'down', ef: 'down', fc: 'up', ge: 'up' };
const TABS = [['nebians', 'NEBians'], ['academy', 'Academy'], ['ai-systems', 'AI'], ['lms', 'LMS'], ['school-systems', 'Schools'], ['saas-tools', 'SaaS'], ['enterprise', 'Enterprise']];
const go = (slug) => (slug === 'ai-systems' ? 'lab.html' : `products/${PRODUCTS.find((p) => p.slug === slug).file}`);
const hero = () => `<section class="ar wrap" id="hero">
  <div class="ar-words"><h1>Where <span>tomorrow gets</span> <span>prototyped today</span></h1><p>Learning, AI and software for schools and businesses, built in Nepal.</p><div class="acts">${button('#products', 'See products')}${button('#contact', 'Build with us', true)}</div></div>
  <div class="ar-sea" aria-hidden="true">${SEA.map(([slug, at]) => { const p = PRODUCTS.find((x) => x.slug === slug); return `<a class="ar-isle i-${at}" href="${go(slug)}" data-isle="${slug}" tabindex="-1">${plate('isle:' + p.plate)}</a>`; }).join('')}${Object.entries(SPAN).map(([at, way]) => `<div class="ar-span s-${at}${way === 'up' ? ' left' : ''}">${plate('span:' + way)}</div>`).join('')}</div>
  <nav class="ar-tabs" aria-label="Products">${TABS.map(([slug, name]) => `<a href="${go(slug)}" data-isle="${slug}">${name}</a>`).join('')}</nav>
</section>`;

export const homeBody = () => [
  hero(),
  sec(headed('Products', link('products/index.html', 'All products')) + productCards('products/', ''), { id: 'products' }),
  sec(headed('AI Lab', link('lab.html', 'More from the lab')) + models(), { id: 'lab' }),
  sec(headed('Systems we build') + systemCards('products/'), { id: 'systems' }),
  sec(headed('Services', link('services.html', 'All services')) + lines(SERVICES), { id: 'services' }),
  `<section class="sec">${stackRun()}</section>`,
  sec(headed('Team', link('about.html', 'About us')) + people(), { id: 'team' }),
  sec(`<div class="ct"><div><div class="head"><h2 class="h2">Contact</h2></div>${contact()}</div>${form()}</div>`, { id: 'contact' }),
].join('\n');
