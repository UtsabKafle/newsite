// Company pages: products hub, services, about, team, lab, careers, contact, privacy, tools hub.
import { SITE, SERVICES, TOOLS, AI, RELEASES, RESEARCH } from './data.mjs';
import { button, link, intro, sec, headed, cards, goRows, lines, models, pair, closing, cols, people, stackGrid, contact, form } from './parts.mjs';
import { productCards, systemCards } from './home.mjs';
import { reading } from './inner.mjs';

const talk = button('contact.html', 'Talk to us');
const page = (file, title, desc, parts, root = '') => ({ file, root, title, desc, body: parts.join('\n') });

export const productsHubPage = () => page('products/index.html', 'Products | Consica Labs', 'Academy, AI systems, LMS, school systems, SaaS tools and enterprise software from Consica Labs.', [
  intro({ title: 'Products', art: 'village' }).replace('class="plate"', 'class="plate low"'),
  sec(productCards('', '../')),
  sec(headed('Systems we build') + systemCards('')),
  sec(pair('Learn with the Academy', goRows([['Explorer Pack', 'Class 5 to 7', 'courses/explorer-pack.html', 'Open'], ['Builder Pack', 'Class 8 to 10', 'courses/builder-pack.html', 'Open'], ['Tools and playgrounds', 'Open in the browser. No installs.', '../tools/index.html', 'Open']]))),
  closing('Not sure which fits?', button('../contact.html', 'Talk to us')),
], '../');

export const servicesPage = () => page('services.html', 'Services | Consica Labs', 'Web applications, mobile apps, learning platforms and AI from Consica Labs.', [
  intro({ title: 'Services', text: 'We design, build and look after software for schools, businesses and startups.', art: 'toolkit', acts: button('contact.html', 'Start a project') }),
  sec(lines(SERVICES)),
  sec(pair('Our stack', stackGrid()), { id: 'stack' }),
  closing('Have a project in mind?', talk),
]);

export const aboutPage = () => page('about.html', 'About | Consica Labs', 'Consica Labs is a software, education technology and AI company based in Shivasatakshi, Nepal.', [
  intro({ title: 'Software should not be a set of isolated islands.', text: 'Consica Labs is a software, education technology and AI company based in Shivasatakshi, Nepal.', art: 'village', acts: talk }).replace('class="plate"', 'class="plate low"'),
  sec(headed('Team') + people(), { id: 'team' }),
  sec(pair('What we do', goRows([
    ['NEBians', 'Free study material and a forum for students in Nepal.', 'products/nebians.html', 'Open'],
    ['Consica Academy', 'Coding, robotics and AI for school students.', 'products/academy.html', 'Open'],
    ['Systems', 'Learning, school, subscription and business software.', 'products/index.html', 'Open'],
    ['Services', 'Web, mobile and AI work for clients.', 'services.html', 'Open'],
  ]))),
  sec(headed('AI Lab', link('lab.html', 'More from the lab')) + models()),
]);

export const labPage = () => page('lab.html', 'AI Lab | Consica Labs', 'Small Nepali speech, reading and writing models from the Consica Labs AI Lab, and the research behind them.', [
  intro({ title: 'AI Lab', text: 'Small models that help people write, speak and read Nepali, on the devices they already use.', art: 'telescope', acts: button(AI + 'playground/', 'Try them') + button(AI, 'Visit the lab', true) }),
  sec(models(), { id: 'models' }),
  sec(pair('Releases', `<div class="tb"><table><thead><tr><th scope="col">Model</th><th scope="col">Does</th><th scope="col">Parameters</th><th scope="col">File</th></tr></thead><tbody>${RELEASES.map(([n, k, p, f]) => `<tr><th scope="row">${n}</th><td>${k}</td><td>${p}</td><td>${f}</td></tr>`).join('')}</tbody></table></div>`), { id: 'releases' }),
  sec(cols([
    ['On your device', 'In the web demos, your voice, text and pictures stay on your device.'],
    ['Runs widely', 'Browsers, phones, desktops, small devices and your own server.'],
    ['Open code', 'The code is MIT. Voice, speech and OCR weights have their own licenses.'],
  ])),
  sec(pair('Research', goRows(RESEARCH.map(([t, m, href]) => [t, m, AI + href, 'Read']))), { id: 'research' }),
  closing('Help test the models', button(AI + 'community/', 'Community') + button('contact.html', 'Work with us', true)),
]);

// Pages that are gone keep their address and lead on, so old links still work.
export const moved = [['team.html', 'about.html#team', 'Team'], ['careers.html', 'contact.html', 'Contact']];

export const contactPage = () => page('contact.html', 'Contact | Consica Labs', 'Contact Consica Labs by email, WhatsApp or the form.', [
  `<section class="intro wrap"><div class="intro-words"><h1>Contact</h1><div style="margin-top:1.75rem">${contact()}</div></div>${intro({ title: '', art: 'postbox' }).match(/<figure[\s\S]*<\/figure>/)[0]}</section>`,
  sec(pair('Send a message', form())),
]);

export function privacyPage() {
  const S = [
    ['collect', 'What we collect', '<p>This site has no accounts, no analytics and no advertising trackers. We do not collect personal data when you browse.</p>'],
    ['browser', 'Your browser', '<p>Your light or dark theme and the chapters you complete in the Academy are saved in your browser. They never leave your device.</p>'],
    ['messages', 'Messages you send', `<p>The contact form opens your own mail app with the message filled in. We only receive what you send, and we use it to reply to you. Write to <a href="mailto:${SITE.email}">${SITE.email}</a> to have it deleted.</p>`],
    ['third-parties', 'Third parties', '<p>These pages load nothing from other companies. Some Academy diagrams and coding tools load code libraries from public servers such as cdnjs, jsDelivr, unpkg and Tailwind. Those servers receive your IP address when they send a file.</p>'],
    ['children', 'Children', '<p>The Academy is for students under the guidance of their school. We do not ask students for personal data on these pages.</p>'],
    ['changes', 'Changes', '<p>If this policy changes, the new version replaces this page. Terms of use are on the <a href="terms-and-conditions.html">Terms and Conditions</a> page.</p>'],
  ];
  return page('privacy.html', 'Privacy | Consica Labs', 'How Consica Labs handles data on its websites.', [intro({ title: 'Privacy', text: 'How Consica Labs handles data on its websites.', art: 'padlock' }), reading(S)]);
}

export const toolsHubPage = () => page('tools/index.html', 'Tools | Consica Academy', 'Interactive coding games, playgrounds and simulators from Consica Academy.', [
  intro({ title: 'Tools and playgrounds', text: 'Open in the browser. No installs.', art: 'breadboard' }),
  sec(cards(TOOLS.map(([n, kind, d, href, art, tone]) => ({ href: `../${href}`, name: n, kind, sum: d, art, tone })), { lead: true })),
  closing('Teaching with these?', button('../products/academy.html', 'Consica Academy')),
], '../');
