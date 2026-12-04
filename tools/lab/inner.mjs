import fs from 'node:fs';
import { SITE, PRODUCTS, ACADEMY, PACKS } from './data.mjs';
import { icon } from './layout.mjs';

const tn = { mint: 'tn-mint', saff: 'tn-saff', coral: 'tn-coral', sage: 'tn-sage' };
const bg = { mint: 'tn-mint', saff: 'tn-saff', coral: 'tn-coral', sage: 'tn-sage' };
const shapes = ['cookie', 'flower', 'sunny', 'clover'];
const mail = (subject) => `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
const back = (href, label) => `<a class="pill-back" href="${href}">${icon('back')}${label}</a>`;

function related(root, list) {
  return `<div class="related">${list.map(([href, name]) => `<a href="${href}">${name}${icon('arrow')}</a>`).join('')}</div>`;
}

function cta(root, text, primary, secondary) {
  return `<div class="cta-band rv"><h2 class="h2">${text}</h2><div class="btn-pair">${primary}${secondary}</div></div>`;
}

export function productPage(p) {
  const root = '../';
  const others = PRODUCTS.filter((x) => x.slug !== p.slug && x.slug !== 'academy').slice(0, 2);
  const feats = p.features.length
    ? `<section class="block-sm"><div class="wrap"><div class="cards">${p.features.map(([t, d, ic], i) => `<div class="tile ${tn[p.tone]} rv" style="--i:${i}"><span class="ico shp shp-${shapes[i % 4]} t-${p.tone}">${icon(ic)}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></div></section>`
    : '';
  const body = `<section class="phero"><div class="wrap">
  ${back(root + 'index.html#products', 'All products')}
  <div class="phero-card ${bg[p.tone]}">
    <div><h1 class="display">${p.name}</h1><p class="lede">${p.title}. ${p.lede}</p>
    <div class="btn-pair"><a class="btn" href="${mail('Demo request: ' + p.name)}">Request a demo ${icon('arrow')}</a><a class="btn btn-tonal" href="${root}index.html#products">View all products</a></div></div>
    <span class="phero-art shp t-${p.tone}">${icon(p.icon)}</span>
  </div></div></section>
${feats}
<section class="block-sm"><div class="wrap"><h2 class="h2 rv">Related products</h2>${related(root, others.map((o) => [o.file, o.name]))}</div></section>`;
  return { file: `products/${p.file}`, root, title: `${p.name} | Consica Labs`, desc: p.lede, current: 'products', body };
}

export function academyPage() {
  const root = '../';
  const p = PRODUCTS[0];
  const A = ACADEMY;
  const body = `<section class="phero"><div class="wrap">
  ${back(root + 'index.html#products', 'All products')}
  <div class="phero-card tn-mint">
    <div><h1 class="display">${p.name}</h1><p class="lede">${p.title}. ${p.lede}</p>
    <div class="btn-pair"><a class="btn" href="#packs">Tech packs ${icon('arrow')}</a><a class="btn btn-tonal" href="${mail('Demo request: Consica Academy')}">Request a demo</a></div></div>
    <span class="phero-art shp">${icon('grad')}</span>
  </div></div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">Empowering critical minds</h2>
  <div class="cards">${A.values.map(([t, d], i) => `<div class="tile ${Object.values(tn)[i]} rv" style="--i:${i}"><span class="tile-num">0${i + 1}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">Building confident builders</h2></div>
  <ul class="rows">${A.builders.map(([t, d, ic], i) => `<li class="rv" style="--i:${i}"><span class="ico shp shp-${shapes[i]} t-${['mint', 'saff', 'coral'][i]}">${icon(ic)}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">Learning paths for every stage</h2>
  <div class="cards">${A.paths.map(([c, t, d], i) => `<div class="tile ${Object.values(tn)[i]} rv" style="--i:${i}"><span class="label">${c}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
</div></section>

<section class="block-sm" id="packs"><div class="wrap">
  <h2 class="h2 rv">Structured tech packs</h2>
  <div class="cards">${A.packs.map(([slug, n, cls, lvl, mods, d, tone], i) => `<a class="tile ${tn[tone]} rv" style="--i:${i}" href="courses/${slug}.html"><div class="chips"><span class="chip">${cls}</span><span class="chip">${lvl}</span><span class="chip">${mods}</span></div><h3>${n}</h3><p>${d}</p><span class="link">View pack ${icon('arrow')}</span></a>`).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">Empower the educators</h2></div>
  <ul class="rows">${A.educators.map(([t, d], i) => `<li class="rv" style="--i:${i}"><span class="ico shp shp-${shapes[i]} t-${['mint', 'saff', 'coral', 'sage'][i]}">${icon(['users', 'chip', 'book', 'chat'][i])}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">Free learning resources</h2>
  <div class="chips rv" style="margin-top:28px">${A.free.map((f) => `<span class="chip chip-c">${f}</span>`).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">Interactive tools and playgrounds</h2>
  <div class="cards">${A.tools.map(([n, kind, d, href, cta2, ic, tone], i) => `<a class="tile ${tn[tone]} rv" style="--i:${i}" href="${root}${href}"><span class="ico shp shp-${shapes[i]} t-${tone}">${icon(ic)}</span><span class="label">${kind}</span><h3>${n}</h3><p>${d}</p><span class="link">${cta2} ${icon('arrow')}</span></a>`).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap"><h2 class="h2 rv">Related products</h2>${related(root, [['lms.html', 'LMS Platforms'], ['school-systems.html', 'School Systems']])}</div></section>`;
  return { file: 'products/academy.html', root, title: 'Consica Academy | Consica Labs', desc: p.lede, current: 'products', body };
}

export function packPage(slug) {
  const k = PACKS[slug];
  const other = PACKS[k.other];
  const root = '../../';
  const tones = ['mint', 'saff', 'coral', 'sage'];
  const chips = [k.cls, k.level, k.count, k.extra].filter(Boolean).map((c) => `<span class="chip">${c}</span>`).join('');
  const body = `<section class="phero"><div class="wrap">
  ${back('../academy.html', 'Consica Academy')}
  <div class="phero-card ${tn[k.tone]}">
    <div><h1 class="display">${k.name}</h1><p class="lede">${k.title}. ${k.lede}</p>
    <div class="chips">${chips}</div>
    <div class="btn-pair" style="margin-top:24px"><a class="btn" href="${mail('Syllabus request: ' + k.name)}">Request full syllabus ${icon('arrow')}</a><a class="btn btn-tonal" href="${k.other}.html">See ${other.name}</a></div></div>
    <span class="phero-art shp t-${k.tone}">${icon('grad')}</span>
  </div></div></section>

<section class="block-sm"><div class="wrap">
  <div class="cards">${k.approach.map(([t, d, ic], i) => `<div class="tile ${tn[tones[i]]} rv" style="--i:${i}"><span class="ico shp shp-${shapes[i]} t-${tones[i]}">${icon(ic)}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">Modules</h2>
  <div class="cards">${k.modules.map(([t, d, href], i) => {
    const inner = `<span class="tile-num">${String(i + 1).padStart(2, '0')}</span><h3>${t}</h3><p>${d}</p>${href ? `<span class="link">Open module ${icon('arrow')}</span>` : ''}`;
    const cls = `tile ${tn[tones[i % 4]]} rv`;
    return href ? `<a class="${cls}" style="--i:${i % 3}" href="${href}">${inner}</a>` : `<div class="${cls}" style="--i:${i % 3}">${inner}</div>`;
  }).join('')}</div>
</div></section>

<section class="block-sm"><div class="wrap">
  <h2 class="h2 rv">${k.projectsTitle}</h2>
  <ul class="rows" style="margin-top:32px">${k.projects.map(([t, d], i) => `<li class="rv" style="--i:${i % 3}"><span class="tile-num" style="min-width:2.2ch">${String(i + 1).padStart(2, '0')}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>

<section class="block-sm"><div class="wrap">
  ${cta(root, `Bring the ${k.name} to your school`, `<a class="btn" href="${mail('Syllabus request: ' + k.name)}">Request syllabus</a>`, `<a class="btn btn-line" href="${k.other}.html">See ${other.name}</a>`)}
</div></section>`;
  return { file: `products/courses/${slug}.html`, root, title: `${k.name} | Consica Academy`, desc: k.lede, current: 'products', body };
}

export function termsPage() {
  const t = JSON.parse(fs.readFileSync(new URL('./terms.json', import.meta.url), 'utf8'));
  const fix = (h) => h.replace(/href="index\.html/g, 'href="index.html');
  const body = `<section class="phero"><div class="wrap">
  ${back('index.html', 'Home')}
  <h1 class="display" style="margin-top:24px;font-size:clamp(40px,5.4vw,80px)">Terms and Conditions</h1>
  <p class="lede" style="margin-top:20px">${t.intro}</p>
  <p style="margin-top:12px;color:var(--on-var)">Last updated: ${t.updated}</p>
  <div class="legal">${t.sections.map((s) => `<section id="${s.id}"><h2>${s.h}</h2>${fix(s.html)}</section>`).join('')}</div>
</div></section>`;
  return { file: 'terms-and-conditions.html', root: '', title: 'Terms and Conditions | Consica Labs', desc: 'Terms and Conditions for Consica Labs websites, platforms and services.', current: '', body };
}

export function notFoundPage() {
  const body = `<section class="nf"><div>
  <div class="glyph-big shp shp-cookie"><svg viewBox="86 70 1395 1428" aria-hidden="true"><use href="#cl-mark"/></svg></div>
  <h1 class="display">Page not found</h1>
  <a class="btn" href="index.html">Back home ${icon('arrow')}</a>
</div></section>`;
  return { file: '404.html', root: '', title: 'Page not found | Consica Labs', desc: 'This page does not exist.', current: '', body };
}
