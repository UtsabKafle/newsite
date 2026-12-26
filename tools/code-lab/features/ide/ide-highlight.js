/* ============================================================
   NEXORA · IDE / Syntax Highlighter  (v4 — Rock Solid)
   Full tokenizer for: HTML · CSS · JavaScript · Python · C++
   Registers as NXApp.IDEHighlight
   ============================================================ */

(function () {
  "use strict";

  /* ── Shared escape ─────────────────────────────────────── */
  function esc(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* Wrap text in a colored span */
  function tok(cls, text) {
    return '<span class="' + cls + '">' + text + "</span>";
  }

  /* ── Protection helper factory ─────────────────────────── */
  function makeProtector() {
    var subs = [];
    return {
      protect: function (html) {
        var id = subs.length;
        subs.push(html);
        return "\u0001P_" + id + "_\u0001";
      },
      restore: function (out) {
        while (out.indexOf("\u0001P_") !== -1) {
          out = out.replace(/\u0001P_(\d+)_\u0001/g, function (_, id) {
            return subs[+id] != null ? subs[+id] : "";
          });
        }
        return out;
      }
    };
  }

  /* ── HTML tokenizer ────────────────────────────────────── */
  function formatHTMLAttributes(raw) {
    if (!raw) return "";
    return raw.replace(
      /(\s+)([a-zA-Z0-9_:-]+)(?:(\s*=\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s>]+))?/g,
      function (_, sp, name, eq, val) {
        var res = sp + tok("tk-att", name);
        if (eq) {
          res += eq + tok("tk-str", val || "");
        }
        return res;
      }
    );
  }

  function hlHTML(code) {
    var out = esc(code);
    var P   = makeProtector();

    /* 1. Comments */
    out = out.replace(/(&lt;!--[\s\S]*?--&gt;)/g, function (m) {
      return P.protect(tok("tk-com", m));
    });

    /* 2. DOCTYPE / Declarations */
    out = out.replace(/(&lt;![A-Za-z][^>]*?&gt;)/gi, function (m) {
      return P.protect(tok("tk-pre", m));
    });

    /* 3. HTML Tags */
    out = out.replace(
      /(&lt;)(\/?)([a-zA-Z0-9_:-]+)((?:(?!&gt;|&lt;).)*?)(\/?&gt;)/g,
      function (_, lt, slash, tag, attrRaw, end) {
        var formattedAttrs = formatHTMLAttributes(attrRaw);
        return P.protect(lt + slash + tok("tk-tag", tag) + formattedAttrs + end);
      }
    );

    return P.restore(out);
  }

  /* ── CSS tokenizer ─────────────────────────────────────── */
  function hlCSS(code) {
    var out = esc(code);
    var P   = makeProtector();

    /* 1. Block comments */
    out = out.replace(/(\/\*[\s\S]*?\*\/)/g, function (m) {
      return P.protect(tok("tk-com", m));
    });

    /* 2. Strings */
    out = out.replace(/("[^"]*"|'[^']*')/g, function (m) {
      return P.protect(tok("tk-str", m));
    });

    /* 3. At-rules */
    out = out.replace(/(^|\n)([ \t]*)(@[\w-]+)/gm, function (_, nl, sp, at) {
      return nl + sp + P.protect(tok("tk-pre", at));
    });

    /* 4. Selectors */
    out = out.replace(/(^|[};])(\s*)([^{};][^{]*?)(\s*\{)/gm, function (_, pre, sp, sel, brace) {
      return pre + sp + P.protect(tok("tk-sel", sel)) + brace;
    });

    /* 5. Properties */
    out = out.replace(/(^\s*|;\s*)([a-zA-Z-]+)(\s*:)/gm, function (_, pre, prop, colon) {
      return pre + P.protect(tok("tk-prop", prop)) + colon;
    });

    /* 6. Hex colors */
    out = out.replace(/(#[0-9a-fA-F]{3,8}\b)/g, function (m) {
      return P.protect(tok("tk-num", m));
    });

    /* 7. Numbers with units */
    out = out.replace(
      /\b(\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|vmin|vmax|s|ms|deg|fr|ch|ex|cm|mm|in|pt|pc)?)\b/g,
      function (m) { return P.protect(tok("tk-num", m)); }
    );

    /* 8. CSS functions */
    out = out.replace(/\b([a-zA-Z][\w-]*)(\s*\()/g, function (_, fn, paren) {
      return P.protect(tok("tk-fn", fn)) + paren;
    });

    /* 9. Keywords / values */
    var CSS_VALS = /\b(auto|none|inherit|initial|unset|normal|bold|italic|center|left|right|top|bottom|flex|grid|block|inline|absolute|relative|fixed|sticky|solid|dashed|dotted|hidden|visible|scroll|clip|transparent|currentColor|serif|sans-serif|monospace)\b/g;
    out = out.replace(CSS_VALS, function (m) {
      return P.protect(tok("tk-key", m));
    });

    return P.restore(out);
  }

  /* ── JavaScript tokenizer ──────────────────────────────── */
  var JS_KEY     = /\b(const|let|var|function|return|if|else|for|while|do|break|continue|new|class|extends|this|typeof|instanceof|try|catch|finally|throw|switch|case|default|await|async|of|in|null|undefined|true|false|delete|void|yield|import|export|from|as|super|static|get|set)\b/g;
  var JS_BUILTIN = /\b(console|Math|Array|Object|String|Number|Boolean|Promise|Error|JSON|Date|Map|Set|Symbol|RegExp|Proxy|Reflect|parseInt|parseFloat|isNaN|isFinite|encodeURI|decodeURI|setTimeout|clearTimeout|setInterval|clearInterval|fetch|document|window|navigator|location|history|addEventListener|removeEventListener|querySelector|querySelectorAll)\b/g;

  function hlJS(code) {
    var out = esc(code);
    var P   = makeProtector();

    /* 1. Block comments */
    out = out.replace(/(\/\*[\s\S]*?\*\/)/g, function (m) {
      return P.protect(tok("tk-com", m));
    });

    /* 2. Line comments */
    out = out.replace(/(\/\/[^\n]*)/g, function (m) {
      return P.protect(tok("tk-com", m));
    });

    /* 3. Template literals */
    out = out.replace(/(`[^`]*`)/g, function (m) {
      return P.protect(tok("tk-str", m));
    });

    /* 4. Strings */
    out = out.replace(/("[^"\n]*")/g, function (m) { return P.protect(tok("tk-str", m)); });
    out = out.replace(/('[^'\n]*')/g, function (m) { return P.protect(tok("tk-str", m)); });

    /* 5. Numbers */
    out = out.replace(/\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?n?)\b/g, function (m) {
      return P.protect(tok("tk-num", m));
    });

    /* 6. Function calls / declarations */
    out = out.replace(/\b([A-Za-z_$][\w$]*)(?=\s*\()/g, function (m) {
      return P.protect(tok("tk-fn", m));
    });

    /* 7. Keywords */
    out = out.replace(JS_KEY, function (m) {
      return P.protect(tok("tk-key", m));
    });

    /* 8. Built-in globals */
    out = out.replace(JS_BUILTIN, function (m) {
      return P.protect(tok("tk-fn", m));
    });

    return P.restore(out);
  }

  /* ── Python tokenizer ──────────────────────────────────── */
  var PY_KEY = /\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b/g;
  var PY_BUILTIN = /\b(print|len|range|type|int|float|str|bool|list|dict|set|tuple|input|open|enumerate|zip|map|filter|sorted|reversed|sum|min|max|abs|round|pow|divmod|isinstance|issubclass|hasattr|getattr|setattr|delattr|vars|dir|id|hash|repr|hex|oct|bin|chr|ord|iter|next|super|property|staticmethod|classmethod|object|Exception|ValueError|TypeError|KeyError|IndexError|AttributeError|ImportError|OSError|RuntimeError|StopIteration|NotImplementedError)\b/g;

  function hlPython(code) {
    var out = esc(code);
    var P   = makeProtector();

    /* 1. Docstrings */
    out = out.replace(/("""[\s\S]*?""")/g, function (m) { return P.protect(tok("tk-str", m)); });
    out = out.replace(/('''[\s\S]*?''')/g, function (m) { return P.protect(tok("tk-str", m)); });

    /* 2. Line comments */
    out = out.replace(/(#[^\n]*)/g, function (m) { return P.protect(tok("tk-com", m)); });

    /* 3. Prefixed + plain strings */
    out = out.replace(/\b([fFbBrRuU]?)("[^"\n]*")/g, function (_, pfx, s) {
      return P.protect(pfx + tok("tk-str", s));
    });
    out = out.replace(/\b([fFbBrRuU]?)('[^'\n]*')/g, function (_, pfx, s) {
      return P.protect(pfx + tok("tk-str", s));
    });

    /* 4. Decorators */
    out = out.replace(/(^|\n)([ \t]*)(@[\w.]+)/gm, function (_, nl, sp, dec) {
      return nl + sp + P.protect(tok("tk-pre", dec));
    });

    /* 5. Numbers */
    out = out.replace(
      /\b(0x[0-9a-fA-F]+|0b[01]+|0o[0-7]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[jJ]?)\b/g,
      function (m) { return P.protect(tok("tk-num", m)); }
    );

    /* 6. def/class names */
    out = out.replace(/\b(def|class)\s+([A-Za-z_]\w*)/g, function (_, kw, name) {
      return P.protect(tok("tk-key", kw)) + " " + P.protect(tok("tk-fn", name));
    });

    /* 7. Keywords */
    out = out.replace(PY_KEY, function (m) { return P.protect(tok("tk-key", m)); });

    /* 8. Built-in functions */
    out = out.replace(PY_BUILTIN, function (m) { return P.protect(tok("tk-fn", m)); });

    /* 9. Dunders */
    out = out.replace(/\b(__\w+__)\b/g, function (m) { return P.protect(tok("tk-att", m)); });

    return P.restore(out);
  }

  /* ── C++ / Arduino tokenizer ────────────────────────────── */
  var CPP_KEY = /\b(void|int|long|float|double|char|byte|bool|boolean|word|unsigned|const|static|if|else|for|while|do|switch|case|break|continue|return|true|false|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|struct|class|public|private|new|delete|sizeof|nullptr|this|virtual|override|final)\b/g;

  function hlCPP(code) {
    var out = esc(code);
    var P   = makeProtector();

    out = out.replace(/(\/\*[\s\S]*?\*\/)/g,   function (m) { return P.protect(tok("tk-com", m)); });
    out = out.replace(/(\/\/[^\n]*)/g,          function (m) { return P.protect(tok("tk-com", m)); });
    out = out.replace(/(^[ \t]*#[\w]+[^\n]*)/gm, function (m) { return P.protect(tok("tk-pre", m)); });
    out = out.replace(/("[^"\n]*"|'[^'\n]')/g,  function (m) { return P.protect(tok("tk-str", m)); });
    out = out.replace(/\b(\d+(?:\.\d+)?[fFuUlL]*)\b/g, function (m) { return P.protect(tok("tk-num", m)); });
    out = out.replace(/\b([A-Za-z_]\w*)(?=\s*\()/g, function (m) { return P.protect(tok("tk-fn", m)); });
    out = out.replace(CPP_KEY, function (m) { return P.protect(tok("tk-key", m)); });

    return P.restore(out);
  }

  /* ── Public API ─────────────────────────────────────────── */
  function highlight(code, lang) {
    if (!code) return "";
    switch (lang) {
      case "html": case "htm": case "svg":              return hlHTML(code);
      case "css":                                       return hlCSS(code);
      case "js": case "javascript": case "mjs":         return hlJS(code);
      case "json":                                      return hlJS(code);
      case "python": case "py":                         return hlPython(code);
      case "cpp": case "c": case "ino": case "h":       return hlCPP(code);
      default:                                          return hlJS(code);
    }
  }

  window.NXApp = window.NXApp || {};
  window.NXApp.IDEHighlight = { highlight: highlight };

})();
