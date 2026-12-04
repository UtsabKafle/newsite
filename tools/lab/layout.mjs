import { SITE } from './data.mjs';
import { sprite } from './icons.mjs';
import { nav, footer } from './shell.mjs';
export { icon, mark } from './icons.mjs';

const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@500;600;700;800&display=swap';
export const THEME_COLOR = { light: '#f5f8ff', dark: '#0b1017' };
const themeBoot = `(function(){var r=document.documentElement,t;try{t=localStorage.getItem('consica-theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';r.setAttribute('data-theme',t);r.classList.add(t,'js');var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'${THEME_COLOR.dark}':'${THEME_COLOR.light}'})()`;

const CSS = ['tokens', 'shapes', 'base', 'components', 'pages'];

export function head({ root, title, desc, file, extra = '', css = CSS }) {
  const url = `${SITE.url}/${file === 'index.html' ? '' : file}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${THEME_COLOR.light}">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:site_name" content="${SITE.name}"><meta property="og:image" content="${SITE.url}/assets/images/og-cover.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}assets/icons/favicon.svg" type="image/svg+xml" id="fav">
<link rel="icon" href="${root}assets/icons/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="${root}favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="${root}assets/icons/apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<script>${themeBoot}</script>
${css.map((c) => `<link rel="stylesheet" href="${root}shared/lab/css/${c}.css">`).join('\n')}
${extra}
</head>`;
}

export function page({ file, root, title, desc, body, extraHead = '', css, bodyClass = '', mainClass = '', scripts = '' }) {
  return `${head({ root, title, desc, file, extra: extraHead, css })}
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
${sprite}
${nav({ root, file })}
<main id="main"${mainClass ? ` class="${mainClass}"` : ''}>
${body}
</main>
${footer({ root })}
<script src="${root}shared/lab/js/lab.js" defer></script>${scripts}
</body>
</html>
`;
}
