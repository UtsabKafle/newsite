// Generates every Consica Labs marketing page from tools/lab/*.mjs. Run: node tools/lab/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, PRODUCTS, TOOLS, AI, MODELS, RESEARCH } from './data.mjs';
import { page } from './layout.mjs';
import { homeBody } from './home.mjs';
import { productsHubPage, servicesPage, aboutPage, labPage, moved, contactPage, privacyPage, toolsHubPage } from './company.mjs';
import { COURSE, modulePage, builderPage } from './course.mjs';
import { BUILDER } from './builder-data.mjs';
import { BUILDER_COURSE } from './builder-course.mjs';
import { productPage, academyPage, packPage, termsPage, notFoundPage } from './inner.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const write = (rel, text) => {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};

const pages = [
  {
    file: 'index.html', root: '', current: '',
    title: 'Consica Labs | Software, EdTech and SaaS',
    desc: 'Consica Labs builds NEBians, Consica Academy and small Nepali AI models, with learning, school and business systems, in Nepal.',
    body: homeBody(),
  },
  academyPage(),
  ...PRODUCTS.filter((p) => p.slug !== 'academy').map(productPage),
  packPage('explorer-pack'),
  packPage('builder-pack'),
  productsHubPage(), servicesPage(), aboutPage(), labPage(), contactPage(), privacyPage(), toolsHubPage(),
  termsPage(),
  ...COURSE.map(modulePage), ...BUILDER.map(builderPage),
  notFoundPage(),
];
pages.forEach((p) => write(p.file, page(p)));
moved.forEach(([file, to, name]) => write(file, `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n<title>${name} | Consica Labs</title>\n<meta http-equiv="refresh" content="0; url=${to}">\n<link rel="canonical" href="${/^https/.test(to) ? to : `${SITE.url}/${to}`}">\n</head>\n<body><a href="${to}">${name}</a></body>\n</html>\n`));
write('products/courses/builder/robotics-with-nodemcu.html', `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n<title>Robotics with ESP32 | Consica Labs</title>\n<meta http-equiv="refresh" content="0; url=robotics-with-esp32.html">\n<link rel="canonical" href="${SITE.url}/products/courses/builder/robotics-with-esp32.html">\n</head>\n<body><a href="robotics-with-esp32.html">Robotics with ESP32</a></body>\n</html>\n`);

// What the search icon looks through: every page, every chapter.
const kind = (f) => (f.startsWith('products/courses/') ? 'Academy' : f.startsWith('tools/') ? 'Tools' : f.startsWith('products/') ? 'Products' : 'Consica Labs');
const found = [
  ...pages.filter((p) => p.file !== '404.html').map((p) => [p.file === 'index.html' ? 'Home' : p.title.split(' | ')[0], p.title.split(' | ').length > 2 ? p.title.split(' | ')[1] : kind(p.file), p.file]),
  ...TOOLS.map(([n, k, , href]) => [n, k, href]),
  ...COURSE.flatMap((m) => m.chapters.map((c) => [(c.short || c.title).replace(/\s+\u2014\s+/g, ', '), `${m.title}, chapter ${c.n}`, `products/courses/lessons/${m.dir}/${c.file}`])),
  ...BUILDER_COURSE.flatMap((m) => m.chapters.map((c) => [c.short, `${m.title}, chapter ${c.n}`, `products/courses/lessons/builder/${m.slug}/${c.file}`])),
  ['Team', 'Consica Labs', 'about.html#team'], ['AI Lab site', 'ai.consicalabs.com', AI],
  ...MODELS.map((m) => [m.name, m.kind, AI + m.href]), ...RESEARCH.map(([t, m, href]) => [t, m, AI + href]), ['Playground', 'Try the models', AI + 'playground/'],
];
write('shared/lab/js/search.js', `// Written by tools/lab/build.mjs.\nwindow.CONSICA_PAGES = ${JSON.stringify(found).replace(/\],\[/g, '],\n[')};\n`);

write('manifest.webmanifest', JSON.stringify({
  name: SITE.name, short_name: 'Consica', start_url: './index.html', scope: './', display: 'standalone',
  background_color: '#ffffff', theme_color: '#ffffff',
  icons: [
    { src: 'assets/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'assets/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'assets/icons/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
  ],
}, null, 2) + '\n');

const urls = ['', ...pages.filter((p) => !['index.html', '404.html'].includes(p.file)).map((p) => p.file)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE.url}/${u}</loc><changefreq>${u ? 'monthly' : 'weekly'}</changefreq><priority>${u ? '0.8' : '1.0'}</priority></url>`).join('\n')}\n</urlset>\n`);
console.log(`built ${pages.length} pages`);
