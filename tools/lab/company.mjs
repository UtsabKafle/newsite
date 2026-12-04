// Company pages: products hub, services, about, team, lab, careers, contact, privacy, tools hub.
import { SITE, PRODUCTS, SERVICES, STACK, VALUES, TEAM, LAB, QUOTES, ROLES, PROCESS, PERKS, TOOLS, STORY } from './data.mjs';
import { icon, mark } from './icons.mjs';

const shapes = ['cookie', 'flower', 'sunny', 'clover'];
const mail = (subject) => `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
const rv = (i = 0) => `class="rv" style="--i:${i % 4}"`;
const STACK_ICON = { TypeScript: 'typescript', Python: 'python', 'Node.js': 'nodejs', PostgreSQL: 'postgresql', TensorFlow: 'tensorflow', OpenAI: 'openai', AWS: 'aws', Docker: 'docker', Tailwind: 'tailwind', Flutter: 'flutter', Dart: 'dart', GraphQL: 'graphql', Kubernetes: 'kubernetes' };

function hero(title, lede, tone, ic, actions = '') {
  return `<section class="phero"><div class="wrap">
  <div class="phero-card tn-${tone}">
    <div><h1 class="display">${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}${actions ? `<div class="btn-pair">${actions}</div>` : ''}</div>
    <span class="phero-art shp t-${tone}">${icon(ic)}</span>
  </div></div></section>`;
}
const cta = (text, a, b = '') => `<section class="block-sm"><div class="wrap"><div class="cta-band rv"><h2 class="h2">${text}</h2><div class="btn-pair">${a}${b}</div></div></div></section>`;
const talk = `<a class="btn" href="contact.html">Talk to us ${icon('arrow')}</a>`;
const toneTile = (t, d, ic, tone, i, extra = '') => `<div class="tile tn-${tone} rv" style="--i:${i % 4}"><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><h3>${t}</h3><p>${d}</p>${extra}</div>`;

export function productsHubPage() {
  const body = `${hero('Products', 'Six products, one ecosystem.', 'azure', 'layers')}
<section class="block-sm"><div class="wrap"><div class="bento">${PRODUCTS.map((p, i) => `<a class="tile ${i === 0 ? 'tn-pri' : 'tn-' + p.tone} rv" style="--i:${i % 4}" href="${p.file}">
  ${i === 0 ? '<span class="tile-art" aria-hidden="true"></span>' : ''}<span class="ico shp shp-${shapes[i % 4]} t-${p.tone}">${icon(p.icon)}</span><h3>${p.name}</h3><p>${p.blurb}</p><span class="go">${icon('arrow')}</span></a>`).join('')}</div></div></section>
<section class="block-sm"><div class="wrap"><h2 class="h2 rv">Learn with the Academy</h2>
  <div class="related rv"><a href="courses/explorer-pack.html">Explorer Pack ${icon('arrow')}</a><a href="courses/builder-pack.html">Builder Pack ${icon('arrow')}</a><a href="../tools/index.html">Tools and playgrounds ${icon('arrow')}</a></div></div></section>
${cta('Not sure which fits?', `<a class="btn" href="../contact.html">Talk to us ${icon('arrow')}</a>`)}`;
  return { file: 'products/index.html', root: '../', title: 'Products | Consica Labs', desc: 'Academy, AI systems, LMS, school systems, SaaS tools and enterprise software from Consica Labs.', body };
}

export function servicesPage() {
  const body = `${hero('Services', 'Engineering and design for teams that need it done properly.', 'sky', 'code', `<a class="btn" href="contact.html">Start a project ${icon('arrow')}</a><a class="btn btn-tonal" href="#process">How we work</a>`)}
<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">What we build</h2></div>
  <ul class="rows">${SERVICES.map(([t, d, ic, tone], i) => `<li ${rv(i)}><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>
<section class="block-sm" id="process"><div class="wrap"><h2 class="h2 rv">How we work</h2>
  <div class="cards">${PROCESS.map(([t, d, ic], i) => toneTile(t, d, ic, ['azure', 'sky', 'aqua', 'cobalt'][i], i, `<span class="tile-num">0${i + 1}</span>`)).join('')}</div></div></section>
<section class="block-sm" id="stack"><div class="wrap"><h2 class="h2 rv">Our stack</h2>
  <ul class="stack rv">${STACK.map((n) => `<li><img src="assets/icons/${STACK_ICON[n]}.svg" alt="" width="28" height="28" loading="lazy">${n}</li>`).join('')}</ul></div></section>
${cta('Have a project in mind?', talk)}`;
  return { file: 'services.html', root: '', title: 'Services | Consica Labs', desc: 'Web and mobile apps, LMS, AI architectures, enterprise systems and security consulting.', body };
}

export function aboutPage() {
  const body = `${hero('About', '', 'cobalt', 'target')}
<section class="block-sm"><div class="wrap">
  <p class="statement rv">Software should not be a set of <em>isolated islands</em>. It should be one fluid ecosystem.</p>
  <div class="values">${VALUES.map(([t, d, ic, tone], i) => `<div class="tile tn-${tone} rv" style="--i:${i}"><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
</div></section>
<section class="block-sm"><div class="wrap split">
  <div class="split-sticky"><h2 class="h2 rv">What we do</h2></div>
  <ul class="rows">${STORY.map(([t, d, ic], i) => `<li ${rv(i)}><span class="ico shp shp-${shapes[i % 4]} t-${['azure', 'sky', 'aqua'][i]}">${icon(ic)}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
</div></section>
<section class="block-sm"><div class="wrap"><h2 class="h2 rv">What partners say</h2></div>
<div class="wrap"><div class="quotes" tabindex="0" aria-label="Partner testimonials">${QUOTES.map(([q, n, r, tone]) => `<figure class="quote tn-${tone}"><blockquote>${q}</blockquote><figcaption><b>${n}</b><span>${r}</span></figcaption></figure>`).join('')}</div></div></section>
${cta('Meet the people behind it', `<a class="btn" href="team.html">Team ${icon('arrow')}</a>`, `<a class="btn btn-line" href="careers.html">Careers</a>`)}`;
  return { file: 'about.html', root: '', title: 'About | Consica Labs', desc: 'Consica Labs unites software engineering, education technology and SaaS into one ecosystem.', body };
}

export function teamPage() {
  const body = `${hero('Team', '', 'azure', 'users')}
<section class="block-sm"><div class="wrap"><div class="team">${TEAM.map(([n, r, img], i) => `<article class="person rv" style="--i:${i}"><div class="avatar shp"><img src="assets/images/team/${img}.jpg" alt="${n}" width="560" height="560" loading="lazy"></div><h3>${n}</h3><p>${r}</p></article>`).join('')}</div></div></section>
${cta('Want to work with us?', `<a class="btn" href="careers.html">Open roles ${icon('arrow')}</a>`, `<a class="btn btn-line" href="contact.html">Contact</a>`)}`;
  return { file: 'team.html', root: '', title: 'Team | Consica Labs', desc: 'The people building Consica Labs.', body };
}

export function labPage() {
  const body = `${hero('Innovation Lab', 'Where tomorrow gets prototyped today.', 'aqua', 'flask')}
<section class="block-sm"><div class="wrap"><div class="lab">${LAB.map(([t, tag, d], i) => `<article class="tile ${i ? 'tn-pri' : 'tn-sky'} rv" style="--i:${i}"><span class="lab-shape shp shp-${i ? 'sunny' : 'flower'}" ${i ? '' : 'style="background:var(--on-c);opacity:.9"'}></span><span class="chip">${tag}</span><h3>${t}</h3><p>${d}</p></article>`).join('')}</div></div></section>
${cta('Research with us', `<a class="btn" href="${mail('Lab collaboration')}">Collaborate ${icon('arrow')}</a>`, `<a class="btn btn-line" href="careers.html">Careers</a>`)}`;
  return { file: 'lab.html', root: '', title: 'Innovation Lab | Consica Labs', desc: 'Edge computer vision and decentralized learning protocols from the Consica Labs Innovation Lab.', body };
}

export function careersPage() {
  const body = `${hero('Careers', 'Build the future with us.', 'cobalt', 'code')}
<section class="block-sm"><div class="wrap"><h2 class="h2 rv">Open roles</h2>
  <div class="roles">${ROLES.map(([t, d], i) => `<div class="role rv" style="--i:${i}"><div><h3>${t}</h3><p>${d}</p></div><a class="btn btn-tonal btn-sm" href="${mail('Application: ' + t)}">Apply ${icon('arrow')}</a></div>`).join('')}</div></div></section>
<section class="block-sm"><div class="wrap"><h2 class="h2 rv">Why Consica</h2>
  <div class="cards">${PERKS.map(([t, d, ic], i) => toneTile(t, d, ic, ['azure', 'sky', 'aqua', 'cobalt'][i], i)).join('')}</div></div></section>
${cta('Do not see your role?', `<a class="btn" href="${mail('Open application')}">Send an application ${icon('arrow')}</a>`)}`;
  return { file: 'careers.html', root: '', title: 'Careers | Consica Labs', desc: 'Open roles at Consica Labs in engineering and education.', body };
}

export function contactPage() {
  const body = `${hero('Contact', '', 'sky', 'chat')}
<section class="block-sm"><div class="wrap"><div class="contact">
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
</div></div></section>`;
  return { file: 'contact.html', root: '', title: 'Contact | Consica Labs', desc: 'Contact Consica Labs by email, WhatsApp or the form.', body };
}

export function privacyPage() {
  const S = [
    ['What we collect', '<p>This site has no accounts, no analytics and no advertising trackers. We do not collect personal data when you browse.</p>'],
    ['Your browser', '<p>One preference is saved in your browser: the light or dark theme you chose. It never leaves your device.</p>'],
    ['Messages you send', `<p>The contact form opens your own mail app with the message filled in. We only receive what you send, and we use it to reply to you. Write to <a href="mailto:${SITE.email}">${SITE.email}</a> to have it deleted.</p>`],
    ['Third parties', '<p>Pages load fonts from Google Fonts. Lesson pages load the Tailwind CSS runtime from its CDN. Those services receive your IP address when they serve files.</p>'],
    ['Children', '<p>The Academy is for students under the guidance of their school. We do not ask students for personal data on these pages.</p>'],
    ['Changes', '<p>If this policy changes, the new version replaces this page. Terms of use are on the <a href="terms-and-conditions.html">Terms and Conditions</a> page.</p>'],
  ];
  const body = `<section class="phero"><div class="wrap"><h1 class="display" style="font-size:clamp(40px,5.4vw,80px)">Privacy</h1>
  <div class="legal">${S.map(([h, t]) => `<section><h2>${h}</h2>${t}</section>`).join('')}</div></div></section>`;
  return { file: 'privacy.html', root: '', title: 'Privacy | Consica Labs', desc: 'How Consica Labs handles data on its websites.', body };
}

export function toolsHubPage() {
  const body = `${hero('Tools and playgrounds', 'Open in the browser. No installs.', 'aqua', 'terminal')}
<section class="block-sm"><div class="wrap"><div class="cards">${TOOLS.map(([n, kind, d, href, ic, tone], i) => `<a class="tile tn-${tone} rv" style="--i:${i % 4}" href="../${href}"><span class="ico shp shp-${shapes[i % 4]} t-${tone}">${icon(ic)}</span><span class="chip">${kind}</span><h3>${n}</h3><p>${d}</p><span class="link">Open ${icon('arrow')}</span></a>`).join('')}</div></div></section>
${cta('Teaching with these?', `<a class="btn" href="../products/academy.html">Consica Academy ${icon('arrow')}</a>`)}`;
  return { file: 'tools/index.html', root: '../', title: 'Tools | Consica Academy', desc: 'Interactive coding games, playgrounds and simulators from Consica Academy.', body };
}
