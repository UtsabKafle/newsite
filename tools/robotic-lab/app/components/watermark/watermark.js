/* NEXORA export signature. Compact vector artwork stays sharp at every PNG size. */
(function () {
  "use strict";
  var script = document.currentScript;
  var logoUrl = new URL("logo.svg", script ? script.src : new URL("components/watermark/watermark.js", document.baseURI)).href;
  var logoPromise = null;
  var WIDTH = 2000, HEIGHT = 150;

  function escapeText(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[char];
    });
  }

  function loadLogo() {
    if (!logoPromise) {
      logoPromise = fetch(logoUrl).then(function (response) {
        if (!response.ok) throw new Error("The NEXORA logo could not be loaded.");
        return response.text();
      }).then(function (source) {
        var match = source.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i);
        if (!match) throw new Error("The NEXORA logo is invalid.");
        return match[1];
      }).catch(function (error) { logoPromise = null; throw error; });
    }
    return logoPromise;
  }

  function text(x, y, content, size, fill, weight) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + (fill || "#f4f4fb") + '" font-weight="' + (weight || 400) + '">' + escapeText(content) + '</text>';
  }

  // Measure and ellipsize before rasterising; long project names never enter
  // the metadata column, and Unicode is truncated at code-point boundaries.
  function lines(context, value, maxWidth, size, limit) {
    context.font = size + "px Arial, sans-serif";
    var chars = Array.from(String(value).replace(/\s+/g, " ").trim()).slice(0, 1000);
    var result = [], row = "";
    for (var i = 0; i < chars.length; i++) {
      if (context.measureText(row + chars[i]).width > maxWidth && row) {
        if (result.length === limit - 1) {
          while (row && context.measureText(row + "…").width > maxWidth) row = Array.from(row).slice(0, -1).join("");
          result.push(row.trim() + "…"); return result;
        }
        var space = row.lastIndexOf(" ");
        if (space > row.length / 2) {
          result.push(row.slice(0, space)); row = row.slice(space + 1);
        } else { result.push(row); row = ""; }
      }
      row += chars[i];
    }
    if (row) result.push(row.trim());
    return result;
  }

  async function createSvg(options) {
    options = options || {};
    var logo = await loadLogo();
    var context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("PNG watermark rendering is unavailable.");
    var title = lines(context, options.circuitName || "Untitled circuit", 1500, 30, 1)[0] || "Untitled circuit";
    /* The project name leads; the lab label and legal brand line recede. */
    var brandSize = 16;
    context.font = "700 " + brandSize + "px Arial, sans-serif";
    while (context.measureText("NEXORA by Consica Labs Pvt.Ltd").width > 700 && brandSize > 14) {
      brandSize--;
      context.font = "700 " + brandSize + "px Arial, sans-serif";
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="150" viewBox="0 0 2000 150" font-family="Arial, sans-serif">' +
      '<g transform="translate(45 35) scale(.82)">' + logo + '</g>' +
      text(205, 53, title, 30, "#9a90f8", 500) +
      text(205, 91, "Robotic Lab", 20, "#a7adc1", 500) +
      text(205, 119, "NEXORA by Consica Labs Pvt.Ltd", brandSize, "#a7adc1", 600) + '</svg>';
  }

  function render(options) {
    return createSvg(options).then(function (svg) {
      return new Promise(function (resolve, reject) {
        var image = new Image();
        image.onload = function () { resolve(image); };
        image.onerror = function () { reject(new Error("The PNG watermark could not be rendered.")); };
        image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      });
    });
  }

  window.NXApp = window.NXApp || {};
  window.NXApp.Watermark = {
    heightForWidth: function (width) { return Math.round(width * HEIGHT / WIDTH); },
    createSvg: createSvg,
    render: render
  };
})();
