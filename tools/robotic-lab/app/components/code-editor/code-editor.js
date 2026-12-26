/* ============================================================
   NEXORA · Component / Code editor  (shared infrastructure)
   A real, dependency-free editor:
     · line numbers + active-line marker + error gutter
     · regex tokenizer (js / html / css / cpp-arduino / python)
     · auto-indent, bracket & quote closing, Tab / Shift+Tab
     · find & replace, Ctrl/Cmd+S + Ctrl/Cmd+Enter hooks
     · undo / redo (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y)
     · bracket matching highlight
     · line comment toggle (Ctrl+/)
     · word-wrap toggle (Alt+Z)
     · error line marking from an external "problems" list
   Used by Code Lab and the Robotic Lab sketch editor.
   ============================================================ */

(function () {
  "use strict";

  var nextHistoryOwner = 0;

  var esc = function (s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };

  var JS_KEY = /\b(const|let|var|function|return|if|else|for|while|do|break|continue|new|class|extends|this|typeof|instanceof|try|catch|finally|throw|switch|case|default|await|async|of|in|null|undefined|true|false|delete|void|yield|import|from|export|default)\b/g;
  var CPP_KEY = /\b(void|int|long|float|double|char|byte|bool|boolean|word|unsigned|const|static|if|else|for|while|do|switch|case|break|continue|return|true|false|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|struct|class|public|private|new|delete|sizeof)\b/g;
  var PY_KEY = /\b(def|class|if|elif|else|for|while|break|continue|return|try|except|finally|raise|with|as|import|from|pass|lambda|yield|assert|del|global|nonlocal|and|or|not|in|is|None|True|False)\b/g;
  var PY_BUILTINS = /\b(print|len|range|input|open|str|int|float|list|dict|tuple|set|sum|min|max|abs|round|enumerate|zip|map|filter|sorted|reversed|chr|ord|hex|bin|oct|type|id|dir|vars|globals|locals|hasattr|getattr|setattr|delattr|isinstance|issubclass|callable|repr|format|help|exit|quit|next|iter|slice|property|staticmethod|classmethod|super|object|bool|bytes|bytearray|memoryview|frozenset|complex|Exception|ValueError|TypeError|KeyError|IndexError|AttributeError|RuntimeError|ZeroDivisionError|FileNotFoundError|IOError|OSError|ImportError|ModuleNotFoundError|NameError|SyntaxError|StopIteration|OverflowError|RecursionError|ArithmeticError|LookupError|AssertionError|NotImplementedError|SystemExit|KeyboardInterrupt|BaseException)\b/g;

  /* ---------- Tokenizers (order matters: comments → strings → rest) ----
     Passes never mutate previously generated markup: every wrapped token is
     parked in `subs` behind a letter-only placeholder, so later regex passes
     (attributes, numbers, functions, selectors…) can never match inside
     their own spans — the bug that rendered HTML lesson code as
     `<class="tk-tag">h1>…` inside the runner editors. */

  function makeProtector() {
    var subs = [];
    function idLetters(n) {
      var s = "";
      do { s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
      return s;
    }
    return {
      prot: function (html) {
        subs.push(html);
        return "\u0001H" + idLetters(subs.length - 1) + "\u0001";
      },
      restore: function (s) {
        while (/\u0001H[a-z]+\u0001/.test(s)) {
          s = s.replace(/\u0001H([a-z]+)\u0001/g, function (_, id) {
            var i = 0;
            for (var k = 0; k < id.length; k++) i = i * 26 + (id.charCodeAt(k) - 97 + 1);
            return subs[i - 1] != null ? subs[i - 1] : "";
          });
        }
        return s;
      }
    };
  }

  function tk(cls, text) {
    return '<span class="' + cls + '">' + text + "</span>";
  }

  function hl(code, lang) {
    var out = esc(code);
    var P = makeProtector();

    if (lang === "html") {
      out = out
        .replace(/(&lt;!--[\s\S]*?--&gt;)/g, function (m) { return P.prot(tk("tk-com", m)); })
        .replace(/(&lt;\/?)([a-zA-Z][\w-]*)(?:(?!&gt;|&lt;).)*?(\/?&gt;)/g,
          function (m, lt, tag) {
            /* highlight attributes INSIDE the match, before parking it */
            var attrs = m.slice(lt.length + tag.length, m.length - (/\/?&gt;$/.exec(m)[0].length));
            attrs = attrs.replace(/([a-zA-Z-]+)(=)("[^"]*"|'[^']*')/g,
              function (_, name, eq, val) { return tk("tk-att", name) + eq + tk("tk-str", val); });
            return P.prot(lt + tk("tk-tag", tag) + attrs + (/\/?&gt;$/.exec(m)[0]));
          });
      return P.restore(out);
    }

    if (lang === "css") {
      out = out
        .replace(/(\/\*[\s\S]*?\*\/)/g, function (m) { return P.prot(tk("tk-com", m)); })
        .replace(/("[^"\n]*"|'[^'\n]*')/g, function (m) { return P.prot(tk("tk-str", m)); })
        .replace(/(^|\n)([ \t]*)(@[\w-]+)/g, function (_, nl, sp, at) { return nl + sp + P.prot(tk("tk-pre", at)); })
        .replace(/(^|[;{\n])([ \t]*)([a-zA-Z-]+)(\s*:)/g,
          function (_, pre, sp, prop, colon) { return pre + sp + P.prot(tk("tk-prop", prop)) + colon; })
        .replace(/(#[0-9a-fA-F]{3,8}\b|\b\d+(\.\d+)?(px|rem|em|%|s|ms|vh|vw|deg)?\b)/g,
          function (m) { return P.prot(tk("tk-num", m)); })
        .replace(/(^|\n)([^{}\n]+)(\{)/g, function (_, pre, sel, brace) { return pre + P.prot(sel) + brace; });
      return P.restore(out);
    }

    if (lang === "python") {
      /* Python: comments → strings → keywords → builtins → numbers → decorators */
      out = out
        .replace(/(#[^\n]*)/g, function (m) { return P.prot(tk("tk-com", m)); })
        .replace(/("""[\s\S]*?""")/g, function (m) { return P.prot(tk("tk-str", m)); })
        .replace(/('''[\s\S]*?''')/g, function (m) { return P.prot(tk("tk-str", m)); })
        .replace(/("[^"\n]*")/g, function (m) { return P.prot(tk("tk-str", m)); })
        .replace(/('[^'\n]*')/g, function (m) { return P.prot(tk("tk-str", m)); })
        .replace(/(@[A-Za-z_]\w*)/g, function (m) { return P.prot(tk("tk-pre", m)); })
        .replace(PY_KEY, function (m) { return P.prot(tk("tk-key", m)); })
        .replace(PY_BUILTINS, function (m) { return P.prot(tk("tk-fn", m)); })
        .replace(/\b(\d+\.?\d*(?:[eE][+-]?\d+)?(?:j|J)?)\b/g, function (m) { return P.prot(tk("tk-num", m)); })
        .replace(/\b([A-Za-z_]\w*)(?=\s*\()/g, function (m) { return P.prot(tk("tk-fn", m)); })
        .replace(/\b(self|cls)\b/g, function (m) { return P.prot(tk("tk-att", m)); });
      return P.restore(out);
    }

    /* js + cpp share the comment/string pass */
    var keys = lang === "cpp" ? CPP_KEY : JS_KEY;
    out = out
      .replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, function (m) { return P.prot(tk("tk-com", m)); })
      .replace(/('[^'\n]*'|"[^"\n]*"|`[^`]*`)/g, function (m) { return P.prot(tk("tk-str", m)); });

    if (lang === "cpp") {
      out = out.replace(/^([ \t]*#[\w]+[^\n]*)/gm, function (m) { return P.prot(tk("tk-pre", m)); });
    }

    out = out
      .replace(keys, function (m) { return P.prot(tk("tk-key", m)); })
      .replace(/\b(\d+\.?\d*)\b/g, function (m) { return P.prot(tk("tk-num", m)); })
      .replace(/\b([A-Za-z_]\w*)(?=\s*\()/g, function (m) { return P.prot(tk("tk-fn", m)); });

    return P.restore(out);
  }

  var PAIRS = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
  /* Index-aligned: the partner of OPENERS[i] is CLOSERS[i]. */
  var OPENERS = "([{";
  var CLOSERS = ")]}";

  /* ---------- Factory ------------------------------------------ */

  function create(host, opts) {
    opts = opts || {};
    var lang = opts.language || "js";

    host.classList.add("nx-editor");
    host.innerHTML =
      '<div class="nx-gutter"></div>' +
      '<div class="nx-scroll">' +
        '<pre class="nx-code" aria-hidden="true"></pre>' +
        '<textarea class="nx-input" spellcheck="false" autocapitalize="off" autocomplete="off" ' +
        'autocorrect="off" wrap="off" aria-label="' + (opts.label || "Code editor") + '"></textarea>' +
      "</div>" +
      '<div class="nx-find">' +
        '<input class="nx-find-q" type="text" placeholder="Find" aria-label="Find" />' +
        '<input class="nx-find-r" type="text" placeholder="Replace" aria-label="Replace" />' +
        '<span class="nx-find-count">0/0</span>' +
        '<button type="button" data-act="prev" aria-label="Previous">&#9650;</button>' +
        '<button type="button" data-act="next" aria-label="Next">&#9660;</button>' +
        '<button type="button" data-act="all">Replace all</button>' +
        '<button type="button" data-act="close" aria-label="Close find"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button>' +
      "</div>";

    var gutter = host.querySelector(".nx-gutter");
    var scroll = host.querySelector(".nx-scroll");
    var pre = host.querySelector(".nx-code");
    var ta = host.querySelector(".nx-input");
    var find = host.querySelector(".nx-find");
    var problems = [];
    var matches = [];
    var matchIdx = 0;
    var wrap = false;

    /* ── Undo / redo stack ── */
    var historyOwner = ++nextHistoryOwner;
    var historyRevision = 0;
    var undoStack = [], redoStack = [];
    var ignoreInput = false;

    /* ── Word wrap ──
       The gutter prints one number per logical line, so it cannot follow a
       wrapped line's extra visual rows; CSS hides it in wrap mode rather
       than letting it drift out of step with the code. */
    function setWrap(on) {
      wrap = !!on;
      host.classList.toggle("is-wrap", wrap);
      ta.setAttribute("wrap", wrap ? "soft" : "off");
      paint();
    }

    function snapshot() {
      return { v: ta.value, s: ta.selectionStart, e: ta.selectionEnd };
    }
    function pushUndo() {
      var st = snapshot();
      if (undoStack.length && undoStack[undoStack.length - 1].v === st.v) return;
      historyRevision += 1;
      undoStack.push(st);
      if (undoStack.length > 200) undoStack.shift();
      redoStack.length = 0;
    }
    function restore(st) {
      ignoreInput = true;
      ta.value = st.v;
      ta.selectionStart = st.s;
      ta.selectionEnd = st.e;
      paint();
      ignoreInput = false;
    }

    function activeLine() {
      return ta.value.slice(0, ta.selectionStart).split("\n").length;
    }

    function paint() {
      var v = ta.value;
      pre.innerHTML = hl(v, lang) + "\n";

      var lines = v.split("\n").length;
      var cur = activeLine();
      var g = "";
      for (var i = 1; i <= lines; i++) {
        var cls = i === cur ? "active" : problems.indexOf(i) !== -1 ? "err" : "";
        g += "<b" + (cls ? ' class="' + cls + '"' : "") + ">" + i + "</b>";
      }
      gutter.innerHTML = g;
      gutter.scrollTop = scroll.scrollTop;

      matchBracket();

      if (typeof opts.onChange === "function") opts.onChange(v);
    }

    /* Keep gutter + highlight aligned while scrolling */
    scroll.addEventListener("scroll", function () {
      gutter.scrollTop = scroll.scrollTop;
    });

    ta.addEventListener("input", function () {
      if (!ignoreInput) pushUndo();
      paint();
    });
    ta.addEventListener("click", paint);
    ta.addEventListener("keyup", function (e) {
      if (e.key.indexOf("Arrow") === 0 || e.key === "Home" || e.key === "End") paint();
    });

    /* ---------- Bracket matching ----------
       Marks the bracket under the caret and its partner.  The marks are
       applied by splitting *text nodes*, not by scanning spans: the HTML
       tokenizer emits nested spans (attributes inside a tag), so summing
       span textContent double-counts and lands on the wrong character.
       A TreeWalker gives true document order and offsets that line up with
       the source string. */
    function clearMatch() {
      var marked = pre.querySelectorAll(".nx-match");
      for (var i = 0; i < marked.length; i++) {
        var el = marked[i];
        var parent = el.parentNode;
        parent.replaceChild(document.createTextNode(el.textContent), el);
        parent.normalize();
      }
    }

    function markAt(pos) {
      var walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT, null);
      var node, acc = 0;
      while ((node = walker.nextNode())) {
        var len = node.nodeValue.length;
        if (pos < acc + len) {
          var tail = node.splitText(pos - acc);
          tail.splitText(1);                    // `tail` now holds 1 char
          var mark = document.createElement("span");
          mark.className = "nx-match";
          tail.parentNode.replaceChild(mark, tail);
          mark.appendChild(tail);
          return true;
        }
        acc += len;
      }
      return false;
    }

    function matchBracket() {
      var v   = ta.value;
      var pos = ta.selectionStart;
      var ch  = v.charAt(pos);
      var isBracket = OPENERS.indexOf(ch) !== -1 || CLOSERS.indexOf(ch) !== -1;

      /* Fast path: caret is not on a bracket and nothing is marked.  paint()
         runs on every scroll event, so this is the hot path. */
      if (!isBracket) {
        if (pre.querySelector(".nx-match")) clearMatch();
        return;
      }

      var forward = OPENERS.indexOf(ch) !== -1;
      var pairIdx = forward ? OPENERS.indexOf(ch) : CLOSERS.indexOf(ch);
      var open    = OPENERS.charAt(pairIdx);
      var close   = CLOSERS.charAt(pairIdx);
      var step    = forward ? 1 : -1;
      var depth   = 1;

      for (var p = pos + step; p >= 0 && p < v.length; p += step) {
        if (v.charAt(p) === open) depth += step;
        else if (v.charAt(p) === close) depth -= step;
        if (depth === 0) {
          clearMatch();
          markAt(pos);
          markAt(p);
          return;
        }
      }

      /* Unmatched — clear any stale mark rather than leaving it behind. */
      clearMatch();
    }

    /* ---------- Key handling ---------- */
    ta.addEventListener("keydown", function (e) {
      var s = ta.selectionStart;
      var en = ta.selectionEnd;
      var v = ta.value;
      var mod = e.ctrlKey || e.metaKey;

      /* Escape closes the find bar from the textarea too, not only from the
         find inputs — otherwise the bar stays open with no way out but the
         close button. */
      if (e.key === "Escape" && find.classList.contains("is-open")) {
        e.preventDefault();
        closeFind();
        return;
      }

      /* Undo / Redo */
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        if (undoStack.length > 1) {
          historyRevision += 1;
          redoStack.push(undoStack.pop());
          restore(undoStack[undoStack.length - 1]);
        }
        return;
      }
      if ((mod && e.key.toLowerCase() === "z" && e.shiftKey) || (mod && e.key.toLowerCase() === "y")) {
        e.preventDefault();
        if (redoStack.length) {
          var st = redoStack.pop();
          historyRevision += 1;
          undoStack.push(st);
          restore(st);
        }
        return;
      }

      /* Save / Run hooks */
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (opts.onSave) opts.onSave(v);
        return;
      }
      if (mod && e.key === "Enter") {
        e.preventDefault();
        if (opts.onRun) opts.onRun(v);
        return;
      }
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        openFind(false);
        return;
      }
      if (mod && e.key.toLowerCase() === "h") {
        e.preventDefault();
        openFind(true);
        return;
      }

      /* Toggle word wrap — the attribute alone does nothing while the CSS
         pins `white-space: pre`, so the class is what actually switches it. */
      if (e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setWrap(!wrap);
        return;
      }

      /* Toggle line comment (Ctrl+/) */
      if (mod && (e.key === "/" || e.key === "Slash" || e.keyCode === 191)) {
        e.preventDefault();
        var startL = v.lastIndexOf("\n", s - 1) + 1;
        var block = v.slice(startL, en);
        var changed;
        if (lang === "python" || lang === "ino") {
          var allCommented = block.split("\n").every(function (ln) { return !ln.trim() || ln.trim().startsWith("#"); });
          changed = allCommented
            ? block.replace(/^# ?/gm, "")
            : block.replace(/^/gm, "# ");
        } else if (lang === "css" || lang === "html") {
          /* Block comments are all-or-nothing: strip if every line is
             already wrapped, otherwise wrap the whole block once. */
          changed = block.replace(/\/\* \s?/gm, "").replace(/\s?\*\//gm, "");
          if (changed === block) changed = "/* " + block + " */";
        } else {
          var allJSCommented = block.split("\n").every(function (ln) { return !ln.trim() || ln.trim().startsWith("//"); });
          changed = allJSCommented
            ? block.replace(/^\/\/ ?/gm, "")
            : block.replace(/^/gm, "// ");
        }
        ta.value = v.slice(0, startL) + changed + v.slice(en);
        ta.selectionStart = startL;
        ta.selectionEnd = startL + changed.length;
        pushUndo();
        paint();
        return;
      }

      /* Tab / Shift+Tab — indent or outdent the selection */
      if (e.key === "Tab") {
        e.preventDefault();
        var indentSize = lang === "python" || lang === "ino" ? 4 : 2;
        var indentUnit = " ".repeat(indentSize);
        if (s !== en || e.shiftKey) {
          var startLine = v.lastIndexOf("\n", s - 1) + 1;
          var block = v.slice(startLine, en);
          var changed = e.shiftKey
            ? block.replace(new RegExp("^ {1," + indentSize + "}", "gm"), "")
            : block.replace(/^/gm, indentUnit);
          ta.value = v.slice(0, startLine) + changed + v.slice(en);
          ta.selectionStart = startLine;
          ta.selectionEnd = startLine + changed.length;
        } else {
          ta.value = v.slice(0, s) + indentUnit + v.slice(en);
          ta.selectionStart = ta.selectionEnd = s + indentSize;
        }
        pushUndo();
        paint();
        return;
      }

      /* Enter — keep indentation, expand blocks */
      if (e.key === "Enter") {
        var ls = v.lastIndexOf("\n", s - 1) + 1;
        /* Named differently from the Tab branch's unit so the two cannot
           share one hoisted `var` and read each other's value. */
        var lineIndent = (v.slice(ls, s).match(/^[ \t]*/) || [""])[0];
        var before = v[s - 1];
        var after = v[s];
        e.preventDefault();

        /* Python-aware: add 4 spaces after colon */
        var extra = "";
        if (lang === "python" && /:\s*$/.test(v.slice(ls, s))) {
          extra = "    ";
        } else if (before === "{" && after === "}") {
          var midIndent = lineIndent + (lang === "python" ? "    " : "  ");
          var ins = "\n" + midIndent + "\n" + lineIndent;
          ta.value = v.slice(0, s) + ins + v.slice(en);
          ta.selectionStart = ta.selectionEnd = s + midIndent.length + 1;
          pushUndo();
          paint();
          return;
        } else if (before === "{" || before === "(" || before === "[") {
          extra = lang === "python" ? "    " : "  ";
        }

        ta.value = v.slice(0, s) + "\n" + lineIndent + extra + v.slice(en);
        ta.selectionStart = ta.selectionEnd = s + 1 + lineIndent.length + extra.length;
        pushUndo();
        paint();
        return;
      }

      /* Auto-close pairs */
      if (PAIRS[e.key] && s === en) {
        var nextCh = v[s] || "";
        if (/[\w"'`]/.test(nextCh) && e.key !== "(" && e.key !== "{" && e.key !== "[") return;
        e.preventDefault();
        ta.value = v.slice(0, s) + e.key + PAIRS[e.key] + v.slice(en);
        ta.selectionStart = ta.selectionEnd = s + 1;
        pushUndo();
        paint();
        return;
      }

      /* Type-over a closing char */
      if ((e.key === ")" || e.key === "]" || e.key === "}" || e.key === '"' || e.key === "'") &&
          s === en && v[s] === e.key) {
        e.preventDefault();
        ta.selectionStart = ta.selectionEnd = s + 1;
        paint();
      }
    });

    /* ---------- Find / replace ----------
       `recount` and `selectMatch` are split because they have different side
       effects: recounting must not move focus (it runs on every keystroke in
       the find box), while selecting a match must focus the textarea so the
       browser scrolls the match into view. */
    function findInput() { return find.querySelector(".nx-find-q"); }

    function recount() {
      var q = findInput().value;
      matches = [];
      if (q) {
        var i = ta.value.indexOf(q);
        while (i !== -1) {
          matches.push(i);
          i = ta.value.indexOf(q, i + q.length);
        }
      }
      if (!matches.length) matchIdx = 0;
      else matchIdx = ((matchIdx % matches.length) + matches.length) % matches.length;
      find.querySelector(".nx-find-count").textContent =
        (matches.length ? matchIdx + 1 : 0) + "/" + matches.length;
      return matches.length;
    }

    /* step: +1 next, -1 previous.  The index moves *before* the selection is
       taken, so the first press advances past the match you are already on. */
    function selectMatch(step, refocusFind) {
      if (!recount()) return;
      var q = findInput().value;
      matchIdx = ((matchIdx + step) % matches.length + matches.length) % matches.length;
      find.querySelector(".nx-find-count").textContent =
        (matchIdx + 1) + "/" + matches.length;
      ta.focus();
      ta.setSelectionRange(matches[matchIdx], matches[matchIdx] + q.length);
      scrollMatchIntoView(matches[matchIdx]);
      paint();
      /* Re-focus the find box when the advance came from it, so that
         Enter-Enter-Enter walks the matches instead of stopping after one. */
      if (refocusFind) findInput().focus();
    }

    function scrollMatchIntoView(pos) {
      var line = ta.value.slice(0, pos).split("\n").length - 1;
      var lh   = parseFloat(getComputedStyle(pre).lineHeight) || 20;
      var top  = line * lh;
      var pad  = 12;
      if (top < scroll.scrollTop + pad) {
        scroll.scrollTop = Math.max(0, top - pad);
      } else if (top + lh > scroll.scrollTop + scroll.clientHeight - pad) {
        scroll.scrollTop = top + lh - scroll.clientHeight + pad;
      }
    }

    function openFind(focusReplace) {
      find.classList.add("is-open");
      var target = focusReplace ? find.querySelector(".nx-find-r") : findInput();
      target.focus();
      if (focusReplace && findInput().value) recount();
    }

    function closeFind() {
      find.classList.remove("is-open");
      ta.focus();
    }

    findInput().addEventListener("input", function () {
      matchIdx = 0;
      recount();
    });

    findInput().addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); selectMatch(e.shiftKey ? -1 : 1, true); }
      if (e.key === "Escape") { closeFind(); }
    });
    find.querySelector(".nx-find-r").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); selectMatch(1, true); }
      if (e.key === "Escape") { closeFind(); }
    });

    find.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.act === "close") {
        closeFind();
      } else if (b.dataset.act === "next") {
        selectMatch(1, false);
      } else if (b.dataset.act === "prev") {
        selectMatch(-1, false);
      } else if (b.dataset.act === "all") {
        var q = findInput().value;
        var r = find.querySelector(".nx-find-r").value;
        if (q) {
          ta.value = ta.value.split(q).join(r);
          pushUndo();
          paint();
          matchIdx = 0;
          recount();
        }
      }
    });

    /* ---------- Public API ---------- */
    var api = {
      el: host,
      textarea: ta,
      getValue: function () { return ta.value; },
      setValue: function (v) {
        ta.value = v == null ? "" : v;
        historyRevision += 1;
        undoStack = [snapshot()];
        redoStack = [];
        paint();
      },
      setLanguage: function (l) {
        lang = l;
        paint();
      },
      setProblems: function (lines) {
        problems = lines || [];
        paint();
      },
      focus: function () { ta.focus(); },
      insert: function (text) {
        var s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + text + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + text.length;
        pushUndo();
        paint();
      },
      cursor: function () {
        var upto = ta.value.slice(0, ta.selectionStart).split("\n");
        return { line: upto.length, col: upto[upto.length - 1].length + 1 };
      },
      refresh: paint,
      /* Public API for the controller.
         `find()` / `replace()` always *open* the bar and never toggle it, so
         a screen-level shortcut and the textarea's own handler can both call
         them for one keystroke without closing what the other just opened. */
      find: function () { openFind(false); },
      replace: function () { openFind(true); },
      toggleFind: function () {
        if (find.classList.contains("is-open")) closeFind();
        else openFind(false);
      },
      closeFind: closeFind,
      isFindOpen: function () { return find.classList.contains("is-open"); },
      findText: function (q) {
        findInput().value = q || "";
        matchIdx = 0;
        openFind(false);
        recount();
      },
      toggleWrap: function () { setWrap(!wrap); return wrap; },
      setWrap: setWrap,
      isWrapped: function () { return wrap; },
      undo: function () {
        if (undoStack.length < 2) return false;
        historyRevision += 1;
        redoStack.push(undoStack.pop());
        restore(undoStack[undoStack.length - 1]);
        return true;
      },
      redo: function () {
        if (!redoStack.length) return false;
        var st = redoStack.pop();
        historyRevision += 1;
        undoStack.push(st);
        restore(st);
        return true;
      },
      canUndo: function () { return undoStack.length > 1; },
      canRedo: function () { return redoStack.length > 0; },
      historyRevision: function () { return historyOwner + ":" + historyRevision; },
      historyDepth: function () { return undoStack.length; }
    };

    api.setValue(opts.value || "");
    return api;
  }

  window.NXApp = window.NXApp || {};
  window.NXApp.CodeEditor = { create: create, highlight: hl };
})();
