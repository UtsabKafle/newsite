// The slow half of the page plates, off the main thread. press.js runs a few of these side by side.
'use strict';

self.onmessage = ({ data: msg }) => {
  const { id, type } = msg;
  try {
    if (type === 'init') {
      importScripts(...msg.scripts);
      for (const m of msg.models) self.InkPress.bloom?.sow(m, 3);
      self.postMessage({ ok: true, type });
    } else if (type === 'render') {
      const { W, H, cell, pixels } = self.InkPress.renderStillPixels(msg);
      self.postMessage({ id, ok: true, type, width: W, height: H, dot: cell, pixels: pixels.buffer }, [pixels.buffer]);
    } else if (type === 'expose') {
      const { smap, far, ...plate } = self.InkPress.exposePlate(msg);
      const arrays = [...Object.values(plate), ...(smap ? [smap, far.hi, far.lo] : [])];
      self.postMessage({ id, ok: true, type, plate, smap, far }, arrays.map((a) => a.buffer));
    }
  } catch (err) {
    self.postMessage({ id, ok: false, type, error: String((err && err.message) || err) });
  }
};
