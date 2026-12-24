// Company pages: products hub, services, about, team, lab, careers, contact, privacy, tools hub.
import { SITE, SERVICES, VALUES, ROLES, PROCESS, PERKS, TOOLS, STORY } from './data.mjs';
import { mail, button, intro, sec, headed, cards, cols, numbered, rows, goRows, lines, pair, closing, people, quotes, stackGrid, contact, form } from './parts.mjs';
import { productCards, labList } from './home.mjs';
import { reading } from './inner.mjs';

const talk = button('contact.html', 'Talk to us');
const page = (file, title, desc, parts, root = '') => ({ file, root, title, desc, body: parts.join('\n') });

export const productsHubPage = () => page('products/index.html', 'Products | Consica Labs', 'Academy, AI systems, LMS, school systems, SaaS tools and enterprise software from Consica Labs.', [
  intro({ title: 'Products', text: 'Six products, one ecosystem.', art: 'village' }).replace('class="plate"', 'class="plate low"'),
  sec(productCards()),
  sec(pair('Learn with the Academy', goRows([['Explorer Pack', 'Class 5 to 7', 'courses/explorer-pack.html', 'Open'], ['Builder Pack', 'Class 8 to 10', 'courses/builder-pack.html', 'Open'], ['Tools and playgrounds', 'Open in the browser. No installs.', '../tools/index.html', 'Open']]))),
  closing('Not sure which fits?', button('../contact.html', 'Talk to us')),
], '../');

export const servicesPage = () => page('services.html', 'Services | Consica Labs', 'Web and mobile apps, LMS, AI architectures, enterprise systems and security consulting.', [
  intro({ title: 'Services', text: 'Engineering and design for teams that need it done properly.', art: 'toolkit', acts: button('contact.html', 'Start a project') + button('#process', 'How we work', true) }),
  sec(headed('What we build') + lines(SERVICES)),
  sec(headed('How we work') + cols(PROCESS.map(([t, d], i) => [t, d, `Step ${i + 1}`])), { id: 'process' }),
  sec(pair('Our stack', stackGrid()), { id: 'stack' }),
  closing('Have a project in mind?', talk),
]);

export const aboutPage = () => page('about.html', 'About | Consica Labs', 'Consica Labs unites software engineering, education technology and SaaS into one ecosystem.', [
  intro({ title: 'Software should not be a set of isolated islands.', text: 'It should be one fluid ecosystem.', art: 'village' }).replace('class="plate"', 'class="plate low"'),
  sec(cols(VALUES)),
  sec(pair('What we do', rows(STORY))),
  sec(headed('What partners say') + quotes()),
  closing('Meet the people behind it', button('team.html', 'Team') + button('careers.html', 'Careers', true)),
]);

export const teamPage = () => page('team.html', 'Team | Consica Labs', 'The people building Consica Labs.', [
  intro({ title: 'Team', text: 'The people building Consica Labs.', art: 'tea' }),
  sec(people()),
  closing('Want to work with us?', button('careers.html', 'Open roles') + button('contact.html', 'Contact', true)),
]);

export const labPage = () => page('lab.html', 'Innovation Lab | Consica Labs', 'Edge computer vision and decentralized learning protocols from the Consica Labs Innovation Lab.', [
  intro({ title: 'Innovation Lab', text: 'Where tomorrow gets prototyped today.', art: 'telescope' }),
  sec(labList()),
  closing('Research with us', button(mail('Lab collaboration'), 'Collaborate') + button('careers.html', 'Careers', true)),
]);

export const careersPage = () => page('careers.html', 'Careers | Consica Labs', 'Open roles at Consica Labs in engineering and education.', [
  intro({ title: 'Careers', text: 'Build the future with us.', art: 'chair' }),
  sec(headed('Open roles') + goRows(ROLES.map(([t, d]) => [t, d, mail('Application: ' + t), 'Apply']))),
  sec(headed('Why Consica') + cols(PERKS)),
  closing('Do not see your role?', button(mail('Open application'), 'Send an application')),
]);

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
