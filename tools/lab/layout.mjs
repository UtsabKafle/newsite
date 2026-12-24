import { SITE } from './data.mjs';
import { nav, footer } from './shell.mjs';
export { icon, mark } from './icons.mjs';

export const THEME_COLOR = { light: '#ffffff', dark: '#0b0c10' };
export const themeBoot = `(function(){var r=document.documentElement,t;try{t=localStorage.getItem('consica-theme')}catch(e){}if(t!=='dark'&&t!=='light')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';r.setAttribute('data-theme',t);r.classList.add(t,'js');var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'${THEME_COLOR.dark}':'${THEME_COLOR.light}'})()`;

export function head({ root, title, desc, file, extra = '', css = ['fonts', 'site'] }) {
  const url = `${SITE.url}/${file === 'index.html' ? '' : file}`;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light" data-root="${root}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${THEME_COLOR.light}">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:site_name" content="${SITE.name}"><meta property="og:image" content="${SITE.url}/assets/images/og-cover.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}assets/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/icons/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="${root}favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="${root}assets/icons/apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<script>${themeBoot}</script>
<link rel="preload" as="font" type="font/woff2" href="${root}shared/lab/fonts/poppins-300-latin.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="${root}shared/lab/fonts/poppins-400-latin.woff2" crossorigin>
${css.map((c) => `<link rel="stylesheet" href="${root}shared/lab/css/${c}.css">`).join('\n')}
${extra}
</head>`;
}

// The pictures. `plate` names the scene; the page then loads the packs those scenes live in.
const PACK = { company: ['toolkit', 'tea', 'telescope', 'chair', 'postbox', 'padlock', 'scales', 'boat', 'breadboard'], academy: ['backpack', 'toolbox', 'globe', 'computer', 'board', 'chip', 'phone', 'browser', 'arm', 'blocks', 'chain', 'snake'], research: ['signpost', 'bells', 'headphones'], glyph: ['lens'], sakhiya: ['songbird'], shrota: ['horn'], transliteration: ['typewriter'] };
export const plate = (name, { cls = '', rest = false, still = false } = {}) => `<figure class="plate${cls ? ' ' + cls : ''}" aria-hidden="true"><canvas data-plate="${name}"${rest ? ' data-rest' : ''}${still ? ' data-still' : ''}></canvas></figure>`;
function plateScripts(root, body) {
  const names = [...body.matchAll(/data-plate="([^"]+)"/g)].map((m) => m[1]); if (!names.length) return '';
  const packs = ['press', 'parts', 'products', ...Object.keys(PACK).filter((k) => PACK[k].some((n) => names.includes(n)))];
  return packs.map((p) => `\n<script defer src="${root}shared/lab/art/plates/${p}.js"${p === 'press' ? ` data-plate-worker="${root}shared/lab/art/plates/worker.js"` : ''}></script>`).join('') + `\n<script defer src="${root}shared/lab/art/plates/start.js"></script>`;
}

export function page({ file, root, title, desc, body, extraHead = '', css, mainClass = '', scripts = '' }) {
  return `${head({ root, title, desc, file, extra: extraHead, css })}
<body>
${nav({ root, file })}
<main id="main"${mainClass ? ` class="${mainClass}"` : ''}>
${body}
</main>
${footer({ root })}
<script src="${root}shared/lab/js/site.js" defer></script>${plateScripts(root, body)}${scripts}
</body>
</html>
`;
}
