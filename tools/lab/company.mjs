// Company pages: products hub, services, about, team, lab, careers, contact, privacy, tools hub.
import { SITE, SERVICES, TOOLS, AI, RELEASES, RESEARCH } from './data.mjs';
import { button, link, intro, sec, headed, cards, lines, models, balls, closing, cols, people, stackGrid, contact, form } from './parts.mjs';
import { productCards, systemCards } from './home.mjs';
import { reading } from './inner.mjs';

const talk = button('contact.html', 'Talk to us');
const page = (file, title, desc, parts, root = '') => ({ file, root, title, desc, body: parts.join('\n') });

export const productsHubPage = () => page('products/index.html', 'Products | Consica Labs', 'Academy, AI systems, LMS, school systems, SaaS tools and enterprise software from Consica Labs.', [
  intro({ title: 'Products', art: 'village' }).replace('class="plate"', 'class="plate low"'),
  sec(productCards('', '../')),
  sec(headed('Systems we build') + systemCards('')),
  sec(headed('Learn with the Academy') + cards([
    { href: 'courses/explorer-pack.html', name: 'Explorer Pack', sum: 'Class 5 to 7', art: 'backpack', tone: 'green' },
    { href: 'courses/builder-pack.html', name: 'Builder Pack', sum: 'Class 8 to 10', art: 'toolbox', tone: 'amber' },
    { href: '../tools/index.html', name: 'Tools and playgrounds', sum: 'Open in the browser. No installs.', art: 'breadboard', tone: 'blue' },
  ])),
  closing('Not sure which fits?', button('../contact.html', 'Talk to us')),
], '../');

export const servicesPage = () => page('services.html', 'Services | Consica Labs', 'Web applications, mobile apps, learning platforms and AI from Consica Labs.', [
  intro({ title: 'Services', text: 'We design, build and look after software for schools, businesses and startups.', art: 'toolkit', acts: button('contact.html', 'Start a project') }),
  sec(lines(SERVICES)),
  sec(headed('Our stack') + stackGrid(), { id: 'stack' }),
  closing('Have a project in mind?', talk),
]);

export const aboutPage = () => page('about.html', 'About | Consica Labs', 'Consica Labs is a software, education technology and AI company based in Shivasatakshi, Nepal.', [
  intro({ title: 'Software should not be a set of isolated islands.', text: 'Consica Labs is a software, education technology and AI company based in Shivasatakshi, Nepal.', art: 'village', acts: talk }).replace('class="plate"', 'class="plate low"'),
  sec(headed('Company') + cols([
    ['Based in Nepal', 'Consica Labs is a software, education technology and AI company based in Shivasatakshi, Nepal.'],
    ['Education technology', 'NEBians gives students free notes, past papers and a forum, while Consica Academy teaches coding, robotics and AI through Explorer Pack for Class 5 to 7 and Builder Pack for Class 8 to 10.'],
    ['Software systems and services', 'We build LMS platforms, school systems, SaaS tools and enterprise software, and take on web, mobile, learning platform and AI projects.'],
    ['AI Lab', 'Our lab builds small Nepali speech, reading and writing models: Sakhiya TTS, Shrota ASR, Glyph OCR and Transliteration LM.'],
  ]), { id: 'company' }),
  sec(headed('What we do') + cards([
    { name: 'NEBians', sum: 'Free study material and a forum for students in Nepal.', href: 'products/nebians.html', art: 'nebians', tone: 'blue' },
    { name: 'Consica Academy', sum: 'Coding, robotics and AI for school students.', href: 'products/academy.html', art: 'academy', tone: 'amber' },
    { name: 'Systems', sum: 'Learning, school, subscription and business software.', href: 'products/index.html', art: 'school', tone: 'red' },
    { name: 'Services', sum: 'Web, mobile and AI work for clients.', href: 'services.html', art: 'toolkit', tone: 'green' },
  ], { half: true })),
  sec(headed('How we work') + cols([
    ['One team from plan to support', 'We design, build and look after software for schools, businesses and startups, and the same team stays with a project after it goes live.'],
    ['Built for Nepali users', 'Our courses, tools and AI models are made for students, schools and organizations in Nepal, with Nepali language support across the AI Lab.'],
    ['Runs where you are', 'Academy tools open in the browser with no installs, and the AI Lab web demos keep voice, text and pictures on your device.'],
  ]), { id: 'how-we-work' }),
  sec(headed('Our stack') + stackGrid(), { id: 'stack' }),
  sec(headed('AI Lab', link('lab.html', 'More from the lab')) + models()),
  sec(headed('Team') + people(), { id: 'team' }),
  closing('Talk to us', button('contact.html', 'Contact') + button('services.html', 'Services', true)),
]);

export const labPage = () => page('lab.html', 'AI Lab | Consica Labs', 'Small Nepali speech, reading and writing models from the Consica Labs AI Lab, and the research behind them.', [
  intro({ title: 'AI Lab', text: 'Small models that help people write, speak and read Nepali, on the devices they already use.', art: 'telescope', acts: button(AI + 'playground/', 'Try them') + button(AI, 'Visit the lab', true) }),
  sec(models(), { id: 'models' }),
  sec(headed('Releases') + balls(RELEASES), { id: 'releases' }),
  sec(cols([
    ['On your device', 'In the web demos, your voice, text and pictures stay on your device.'],
    ['Runs widely', 'Browsers, phones, desktops, small devices and your own server.'],
    ['Open code', 'The code is MIT. Voice, speech and OCR weights have their own licenses.'],
  ])),
  sec(headed('Research') + cards(RESEARCH.map(([t, m, href, art, tone]) => ({ href: AI + href, name: t, kind: m, art, tone }))), { id: 'research' }),
  closing('Help test the models', button(AI + 'community/', 'Community') + button('contact.html', 'Work with us', true)),
]);

// Pages that are gone keep their address and lead on, so old links still work.
export const moved = [['team.html', 'about.html#team', 'Team'], ['careers.html', 'contact.html', 'Contact']];

export const contactPage = () => page('contact.html', 'Contact | Consica Labs', 'Contact Consica Labs by email, WhatsApp or the form.', [
  intro({ title: 'Contact', text: 'Reach Consica Labs in Shivasatakshi by WhatsApp, email or the form below.', art: 'postbox' }),
  sec(`<div class="ct"><div><div class="head"><h2 class="h2">Contact details</h2></div>${contact()}</div>${form()}</div>`),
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
