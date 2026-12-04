// Renders the Consica Labs icon set from the traced CL mark (assets/icons/logo.svg).
// Needs @resvg/resvg-js on the module path:  NODE_PATH=/path/to/node_modules node tools/lab/brand-assets.cjs
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const R = path.resolve(__dirname, '../..') + '/';
const D = fs.readFileSync(R + 'assets/icons/logo.svg', 'utf8').match(/ d="([^"]+)"/)[1];
const LIGHT = { tile: '#0959c8', mark: '#ffffff' };
const DARK = { tile: '#a9c7ff', mark: '#002f66' };
const S = 0.235;
const mark = (fill, sc = 1) => `<path fill="${fill}" fill-rule="evenodd" transform="translate(256 256) scale(${S * sc}) translate(-783.5 -784)" d="${D}"/>`;
const tile = (c, rx = 120, sc = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Consica Labs"><rect width="512" height="512" rx="${rx}" fill="${c.tile}"/>${mark(c.mark, sc)}</svg>`;
const auto = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Consica Labs">
  <style>
    .tile{fill:${LIGHT.tile}}.mark{fill:${LIGHT.mark}}
    @media (prefers-color-scheme:dark){.tile{fill:${DARK.tile}}.mark{fill:${DARK.mark}}}
  </style>
  <rect class="tile" width="512" height="512" rx="120"/>
  <path class="mark" fill-rule="evenodd" transform="translate(256 256) scale(${S}) translate(-783.5 -784)" d="${D}"/>
</svg>
`;
const png = (svg, size) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
const w = (rel, data) => fs.writeFileSync(R + rel, data);

w('assets/icons/favicon.svg', auto);
w('assets/brand/consica-labs-favicon.svg', auto);
w('assets/brand/tile-light.svg', tile(LIGHT));
w('assets/brand/tile-dark.svg', tile(DARK));
w('assets/brand/consica-labs-mark.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="86 70 1395 1428" role="img" aria-label="Consica Labs"><path fill="currentColor" fill-rule="evenodd" d="${D}"/></svg>\n`);
w('assets/icons/favicon-32.png', png(tile(LIGHT), 32));
w('assets/icons/icon-192.png', png(tile(LIGHT), 192));
w('assets/icons/icon-512.png', png(tile(LIGHT), 512));
w('assets/icons/apple-touch-icon.png', png(tile(LIGHT, 0, 0.8), 180));
w('assets/icons/icon-maskable-512.png', png(tile(LIGHT, 0, 0.78), 512));
const p = png(tile(LIGHT), 48);
const h = Buffer.alloc(22);
h.writeUInt16LE(0, 0); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h[6] = 48; h[7] = 48; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(p.length, 14); h.writeUInt32LE(22, 18);
w('favicon.ico', Buffer.concat([h, p]));

// social cover: solid ink, the mark large, product shapes in the tonal blues. Wordmark drawn from the mark only (no font dependency).
const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#04204a"/>
<rect x="640" y="40" width="520" height="550" rx="64" fill="#0959c8"/>
<g transform="translate(900 315) scale(.3) translate(-783.5 -784)"><path fill="#ffffff" fill-rule="evenodd" d="${D}"/></g>
<rect x="72" y="72" width="96" height="96" rx="28" fill="#a9c7ff"/><g transform="translate(120 120) scale(.0517) translate(-783.5 -784)"><path fill="#002f66" fill-rule="evenodd" d="${D}"/></g>
<text x="72" y="400" font-family="Bricolage Grotesque, Poppins, DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="104" fill="#dbe7ff">Consica</text>
<text x="72" y="510" font-family="Bricolage Grotesque, Poppins, DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="104" fill="#a9c7ff">Labs</text></svg>`;
w('assets/brand/og-cover.svg', og);
w('assets/images/og-cover.png', png(og, 1200));
console.log('brand assets written');
