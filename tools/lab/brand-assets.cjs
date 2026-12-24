// Draws the maskable icon, the dark tile, the mark and the share picture. Every other icon is the shared Consica Labs set.
// Needs @napi-rs/canvas on the module path:  NODE_PATH=/path/to/node_modules node tools/lab/brand-assets.cjs
const fs = require('fs'), path = require('path'), C = require('@napi-rs/canvas');
const R = path.resolve(__dirname, '../..') + '/', art = R + 'shared/lab/art/plates/', M = fs.readFileSync(R + 'tools/lab/svg/mark.txt', 'utf8').trim();
const words = [...fs.readFileSync(R + 'tools/lab/svg/wordmark.svg', 'utf8').matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
globalThis.ImageData = C.ImageData; globalThis.Path2D = C.Path2D;
for (const w of [300, 400, 500, 600]) for (const s of ['latin', 'devanagari']) C.GlobalFonts.registerFromPath(`${R}shared/lab/fonts/poppins-${w}-${s}.woff2`, 'Poppins');
C.GlobalFonts.registerFromPath(`${R}shared/lab/fonts/poppins-300-latin.woff2`, 'Poppins Light'); C.GlobalFonts.registerFromPath(`${R}shared/lab/fonts/poppins-400-latin.woff2`, 'Poppins Plain');
const w = (rel, data) => fs.writeFileSync(R + rel, data);
const mark = (g, x, y, h, fill) => { g.save(); g.translate(x, y); g.scale(h / 1820, h / 1820); g.fillStyle = fill; g.fill(new C.Path2D(M)); g.restore(); };
w('assets/brand/consica-labs-mark.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1779.5 1820" role="img" aria-label="Consica Labs"><path fill="currentColor" d="${M}"/></svg>\n`);
w('assets/brand/tile-dark.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#F4EFE7"/><svg x="12" y="11" width="40" height="41" viewBox="0 0 1779.5 1820"><path fill="#16120E" d="${M}"/></svg></svg>\n`);
{ const c = C.createCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#101329'; g.fillRect(0, 0, 512, 512); mark(g, 256 - 128 * 1779.5 / 1820, 128, 256, '#fff'); w('assets/icons/icon-maskable-512.png', c.toBuffer('image/png')); }
// The share picture: the line from the home page over the one shore all the products stand on.
for (const f of ['press.js', 'parts.js', 'products.js']) require(art + f);
{
  const c = C.createCanvas(1200, 630), g = c.getContext('2d'), p = C.createCanvas(1, 1); g.fillStyle = '#E8EDFA'; g.fillRect(0, 0, 1200, 630);
  Object.defineProperty(p, 'ownerDocument', { value: { createElement: () => C.createCanvas(1, 1) } });
  globalThis.InkPress.createPainter(p, { scene: 'village', dark: false, width: 1300, height: 0, dot: 1 })(3.6); g.drawImage(p, -50, 74);
  mark(g, 60, 52, 38, '#16120E'); g.save(); g.translate(112, 63); g.scale(.2, .2); g.fillStyle = '#16120E'; for (const d of words) g.fill(new C.Path2D(d), 'evenodd'); g.restore();
  g.fillStyle = '#676873'; g.font = '21px "Poppins Plain"'; g.fillText('labs', 253, 83);
  g.fillStyle = '#16120E'; g.font = '60px "Poppins Light"'; g.letterSpacing = '-3px'; g.fillText('Where tomorrow gets', 58, 172); g.fillText('prototyped today', 58, 240);
  w('assets/images/og-cover.png', c.toBuffer('image/png'));
}
console.log('brand assets written');
