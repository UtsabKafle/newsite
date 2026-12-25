import fs from 'node:fs';

const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M11 7.3 6 16.7M13 7.3l5 9.4M7.5 19h9"/>',
};
export const icon = (n, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const svg = (f) => fs.readFileSync(new URL(`./svg/${f}`, import.meta.url), 'utf8').trim();
export const mark = () => `<svg viewBox="0 0 1779.5 1820" aria-hidden="true"><path fill="currentColor" d="${svg('mark.txt')}"/></svg>`;
export const wordmark = svg('wordmark.svg').replace(/<svg[^>]*>/, '<svg viewBox="0 -38 666 138" aria-hidden="true">');
export const lockup = svg('lockup.svg').replace(/<svg[^>]*>/, '<svg viewBox="0 0 1220 220" aria-hidden="true">');
