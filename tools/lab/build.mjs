// Generates every Consica Labs marketing page from tools/lab/*.mjs. Run: node tools/lab/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, PRODUCTS } from './data.mjs';
import { page } from './layout.mjs';
import { homeBody } from './home.mjs';
import { productsHubPage, servicesPage, aboutPage, teamPage, labPage, careersPage, contactPage, privacyPage, toolsHubPage } from './company.mjs';
import { COURSE, modulePage, builderPage } from './course.mjs';
import { BUILDER } from './builder-data.mjs';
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
    desc: 'Consica Labs unites software engineering, education technology and SaaS into one human-centered ecosystem.',
    body: homeBody(),
  },
  academyPage(),
  ...PRODUCTS.filter((p) => p.slug !== 'academy').map(productPage),
  packPage('explorer-pack'),
  packPage('builder-pack'),
  productsHubPage(), servicesPage(), aboutPage(), teamPage(), labPage(), careersPage(), contactPage(), privacyPage(), toolsHubPage(),
  termsPage(),
  ...COURSE.map(modulePage), ...BUILDER.map(builderPage),
  notFoundPage(),
];
pages.forEach((p) => write(p.file, page(p)));

write('manifest.webmanifest', JSON.stringify({
  name: SITE.name, short_name: 'Consica', start_url: './index.html', scope: './', display: 'standalone',
  background_color: '#f5f8ff', theme_color: '#0959c8',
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
