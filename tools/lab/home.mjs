import { SITE, PRODUCTS, SERVICES, STACK, VALUES, TEAM, LAB, QUOTES, ROLES } from './data.mjs';
import { icon, mark } from './layout.mjs';

const rv = (i = 0) => `class="rv" style="--i:${i}"`;
const shapes = ['cookie', 'flower', 'sunny', 'clover'];
const more = (href, label) => `<div class="more rv"><a class="btn btn-tonal" href="${href}">${label} ${icon('arrow')}</a></div>`;

function hero() {
  return `<section class="hero" id="hero">
  <div class="wrap hero-in">
    <div>
      <h1 class="display">Where tomorrow gets prototyped<span class="glyph" aria-hidden="true"></span>today</h1>
      <p class="lede">Software, education and SaaS in one connected ecosystem.</p>
      <div class="btn-pair"><a class="btn" href="#products">Explore ecosystem ${icon('arrow')}</a><a class="btn btn-tonal" href="#contact">Build with us</a></div>
    </div>
    <div class="stage" aria-hidden="true">
      <div class="stage-blob"></div>
      <div class="stage-mark">${mark()}</div>
      <div class="float f-1">${icon('grad')}</div>
      <div class="float f-2">${icon('spark')}</div>
      <div class="float f-3">${icon('code')}</div>
    </div>
  </div>
</section>
<div class="strip" aria-hidden="true"><div class="strip-track">${[0, 1].map(() => `<ul>${STACK.map((s) => `<li><span class="dot"></span>${s}</li>`).join('')}</ul>`).join('')}</div></div>`;
}

function products() {
  const tn = { azure: 'tn-azure', sky: 'tn-sky', aqua: 'tn-aqua', cobalt: 'tn-cobalt' };
  const tiles = PRODUCTS.map((p, i) => {
    const cls = i === 0 ? 'tn-pri' : tn[p.tone];
    return `<a class="tile ${cls} rv" style="--i:${i}" href="products/${p.file}">
      ${i === 0 ? '<span class="tile-art" aria-hidden="true"></span>' : ''}
      <span class="ico shp shp-${shapes[i % 4]} t-${p.tone}">${icon(p.icon)}</span>
      <h3>${p.name}</h3><p>${p.blurb}</p>
      <span class="go">${icon('arrow')}</span></a>`;
  }).join('');
  return `<section class="block" id="products"><div class="wrap">
  <h2 class="h2 rv">Product universe</h2>
  <div class="bento">${tiles}</div>
  ${more('products/index.html', 'All products')}
</div></section>`;
}

function services() {
  return `<section class="block" id="services"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">What we build</h2>${more('services.html', 'All services')}</div>
  <ul class="rows">${SERVICES.map(([t, d, ic, tone], i) => `<li ${rv(i)}><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>`;
}

function vision() {
  const tn = { azure: 'tn-azure', sky: 'tn-sky', aqua: 'tn-aqua', cobalt: 'tn-cobalt' };
  return `<section class="block" id="vision"><div class="wrap">
  <p class="statement rv">Software should not be a set of <em>isolated islands</em>. It should be one fluid ecosystem.</p>
  <div class="values">${VALUES.map(([t, d, ic, tone], i) => `<div class="tile ${tn[tone]} rv" style="--i:${i}"><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
  ${more('about.html', 'About us')}
</div></section>`;
}

function team() {
  return `<section class="block" id="team"><div class="wrap">
  <h2 class="h2 rv">Leadership and culture</h2>
  <div class="team">${TEAM.map(([n, r, img], i) => `<article class="person rv" style="--i:${i}"><div class="avatar shp"><img src="assets/images/team/${img}.jpg" alt="${n}" width="560" height="560" loading="lazy"></div><h3>${n}</h3><p>${r}</p></article>`).join('')}</div>
  ${more('team.html', 'Meet the team')}
</div></section>`;
}

function lab() {
  return `<section class="block" id="lab"><div class="wrap">
  <h2 class="h2 rv">Innovation Lab</h2>
  <div class="lab">${LAB.map(([t, tag, d], i) => `<article class="tile ${i ? 'tn-pri' : 'tn-sky'} rv" style="--i:${i}"><span class="lab-shape shp shp-${i ? 'sunny' : 'flower'}" ${i ? '' : 'style="background:var(--on-c);opacity:.9"'}></span><span class="chip">${tag}</span><h3>${t}</h3><p>${d}</p></article>`).join('')}</div>
  ${more('lab.html', 'Innovation Lab')}
</div></section>`;
}

function quotes() {
  const tn = { azure: 'tn-azure', sky: 'tn-sky', aqua: 'tn-aqua', cobalt: 'tn-cobalt' };
  return `<section class="block" id="testimonials"><div class="wrap">
  <h2 class="h2 rv">What partners say</h2>
</div>
<div class="wrap"><div class="quotes" tabindex="0" aria-label="Partner testimonials">${QUOTES.map(([q, n, r, tone]) => `<figure class="quote ${tn[tone]}"><blockquote>${q}</blockquote><figcaption><b>${n}</b><span>${r}</span></figcaption></figure>`).join('')}</div></div>
<div class="wrap">${more('about.html', 'More about us')}</div>
</section>`;
}

function careers() {
  return `<section class="block" id="careers"><div class="wrap">
  <h2 class="h2 rv">Build the future with us</h2>
  <div class="roles">${ROLES.map(([t, d], i) => `<div class="role rv" style="--i:${i}"><div><h3>${t}</h3><p>${d}</p></div><a class="btn btn-tonal btn-sm" href="mailto:${SITE.email}?subject=${encodeURIComponent('Application: ' + t)}">Apply ${icon('arrow')}</a></div>`).join('')}</div>
  ${more('careers.html', 'All careers')}
</div></section>`;
}

function contact() {
  return `<section class="block" id="contact"><div class="wrap">
  <h2 class="h2 rv">Let's build together</h2>
  <div class="contact">
    <div class="contact-info rv">
      <div class="info"><span class="ico shp shp-cookie">${icon('pin')}</span><div><b>${SITE.location}</b><span>Location</span></div></div>
      <a class="info" href="https://wa.me/977${SITE.whatsapp.replace(/^0+/, '')}"><span class="ico shp shp-flower t-sky">${icon('chat')}</span><div><b>${SITE.whatsapp}</b><span>WhatsApp</span></div></a>
      <a class="info" href="mailto:${SITE.email}"><span class="ico shp shp-sunny t-aqua">${icon('mail')}</span><div><b>${SITE.email}</b><span>Email</span></div></a>
    </div>
    <form class="form rv" id="contact-form" novalidate style="--i:2">
      <h3>Send a message</h3>
      <div class="field"><label for="name">Name</label><input id="name" name="name" type="text" autocomplete="name" required></div>
      <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="message">Message</label><textarea id="message" name="message" rows="4" required></textarea></div>
      <button class="btn" type="submit">Send message ${icon('arrow')}</button>
      <p class="form-note" id="form-note" role="status" aria-live="polite"></p>
    </form>
  </div>
</div></section>`;
}

export const homeBody = () => [hero(), products(), services(), vision(), team(), lab(), quotes(), careers(), contact()].join('\n');
