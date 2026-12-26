/* ============================================================
   NEXORA · IDE / Editor
   A polished, dependency-free code editor:
     · Line numbers + active-line gutter marker
     · Full syntax highlighting via NXApp.IDEHighlight
     · Python-aware auto-indent (indent after ':')
     · Tab / Shift-Tab block indent · bracket/quote auto-close
     · Find & Replace (Ctrl+F / Ctrl+H) — public find() / replace()
     · Undo / redo (Ctrl+Z · Ctrl+Shift+Z · Ctrl+Y)
     · Bracket-match highlight on the caret
     · Line-comment toggle (Ctrl+/) · word-wrap toggle (Alt+Z)
     · Error line gutter marks from external problems list
     · Ctrl+S → onSave  ·  Ctrl+Enter → onRun
   Registers: NXApp.IDEEditor  (also aliases NXApp.CodeEditor)
   ============================================================ */

(function () {
  "use strict";

  var nextHistoryOwner = 0;

  /* ── Pair characters for auto-close ──────────────────────── */
  var PAIRS = {
    "(": ")", "[": "]", "{": "}",
    '"': '"', "'": "'", "`": "`"
  };

  /* ── Languages that indent after ':' (Python style) ─────── */
  var COLON_INDENT = { python: true, py: true };

  /* ── Bracket pairs, for the caret match highlight ────────── */
  var OPENERS = "([{";
  var CLOSERS = ")]}";

  /* ── factory ─────────────────────────────────────────────── */
  function create(host, opts) {
    opts = opts || {};
    var lang = opts.language || "js";

    /* Build DOM ──────────────────────────────────────────── */
    host.classList.add("nx-editor");
    host.innerHTML =
      '<div class="nx-gutter" aria-hidden="true"></div>' +
      '<div class="nx-scroll">' +
        '<div class="nx-active-line" aria-hidden="true"></div>' +
        '<pre class="nx-code" aria-hidden="true"></pre>' +
        '<textarea class="nx-input" spellcheck="false" autocapitalize="off" ' +
        'autocomplete="off" autocorrect="off" wrap="off" ' +
        'aria-label="' + (opts.label || "Code editor") + '"></textarea>' +
      "</div>" +
      '<div class="nx-find" role="dialog" aria-label="Find and replace">' +
        '<input class="nx-find-q" type="text" placeholder="Find…" aria-label="Find" />' +
        '<input class="nx-find-r" type="text" placeholder="Replace…" aria-label="Replace" />' +
        '<span class="nx-find-count" aria-live="polite">0/0</span>' +
        '<button type="button" data-act="prev" aria-label="Previous match">↑</button>' +
        '<button type="button" data-act="next" aria-label="Next match">↓</button>' +
        '<button type="button" data-act="all">Replace all</button>' +
        '<button type="button" data-act="close" aria-label="Close find">✕</button>' +
      "</div>";

    var gutter   = host.querySelector(".nx-gutter");
    var scroll   = host.querySelector(".nx-scroll");
    var activeLn = host.querySelector(".nx-active-line");
    var pre      = host.querySelector(".nx-code");
    var ta       = host.querySelector(".nx-input");
    var find     = host.querySelector(".nx-find");

    var problems  = [];
    var matches   = [];
    var matchIdx  = 0;
    var wrap      = false;

    /* ── Undo / redo history ─────────────────────────────────
       A snapshot is the whole value plus the selection, pushed on every
       edit.  `undoStack[0]` is the state the editor was opened with, so
       Ctrl+Z stops there instead of emptying the buffer.
       Snapshots are pushed from the `input` event (after the change) and
       from each keydown branch that rewrites `ta.value` directly, because
       programmatic writes do not fire `input`. */
    var historyOwner = ++nextHistoryOwner;
    var historyRevision = 0;
    var undoStack = [];
    var redoStack = [];

    function snapshot() {
      return { v: ta.value, s: ta.selectionStart, e: ta.selectionEnd };
    }

    function pushUndo() {
      var st = snapshot();
      var top = undoStack[undoStack.length - 1];
      if (top && top.v === st.v && top.s === st.s && top.e === st.e) return;
      historyRevision += 1;
      undoStack.push(st);
      if (undoStack.length > 200) undoStack.shift();
      redoStack.length = 0;
    }

    function restore(st) {
      ta.value = st.v;
      ta.selectionStart = st.s;
      ta.selectionEnd = st.e;
      paintNow();
    }

    function undo() {
      if (undoStack.length < 2) return false;
      historyRevision += 1;
      redoStack.push(undoStack.pop());
      restore(undoStack[undoStack.length - 1]);
      return true;
    }

    function redo() {
      if (!redoStack.length) return false;
      var st = redoStack.pop();
      historyRevision += 1;
      undoStack.push(st);
      restore(st);
      return true;
    }

    /* ── Helpers ────────────────────────────────────────── */
    function activeLine() {
      return ta.value.slice(0, ta.selectionStart).split("\n").length;
    }

    function lineHeight() {
      return parseFloat(getComputedStyle(pre).lineHeight) || 20;
    }

    /* ── Highlight + repaint ───────────────────────────── */
    function paintNow() {
      var v    = ta.value;
      var HL   = window.NXApp.IDEHighlight;
      var html = HL ? HL.highlight(v, lang) : v;
      pre.innerHTML = html + "\n";

      var lines = v.split("\n").length;
      var cur   = activeLine();
      var g     = "";
      for (var i = 1; i <= lines; i++) {
        var cls = i === cur
          ? "active"
          : problems.indexOf(i) !== -1
            ? "err"
            : "";
        g += "<b" + (cls ? ' class="' + cls + '"' : "") + ">" + i + "</b>";
      }
      gutter.innerHTML = g;
      gutter.scrollTop = scroll.scrollTop;

      /* Active-line highlight overlay — offset by scrollTop so it tracks scroll */
      var lh   = lineHeight();
      var top  = (cur - 1) * lh - scroll.scrollTop;
      activeLn.style.top    = (top + 12) + "px"; // 12px = editor padding-top
      activeLn.style.height = lh + "px";

      matchBracket();

      if (typeof opts.onChange === "function") opts.onChange(v);
    }

    /* ── Bracket matching ────────────────────────────────────
       Marks the bracket under the caret and its partner.  The marks are
       applied by splitting *text nodes* rather than by scanning spans:
       the HTML tokenizer emits nested spans (attributes inside a tag), so
       summing span textContent double-counts and lands on the wrong
       character.  A TreeWalker gives true document order and offsets that
       line up with the source string. */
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

    /* Coalesce repaints to one per animation frame: typing fires paint()
       per keystroke, and a full re-highlight of a large file per keystroke
       is the editor's main lag source. Callers that need a synchronous
       repaint (setValue/restore) use paintNow() directly. */
    var paintPending = false;
    function paint() {
      if (paintPending) return;
      paintPending = true;
      requestAnimationFrame(function () { paintPending = false; paintNow(); });
    }

    function matchBracket() {
      var v   = ta.value;
      var pos = ta.selectionStart;
      var ch  = v.charAt(pos);
      var isBracket = OPENERS.indexOf(ch) !== -1 || CLOSERS.indexOf(ch) !== -1;

      /* Fast path: the caret is not on a bracket and nothing is marked.
         `paint()` runs on every scroll event, so this is the hot path. */
      if (!isBracket) {
        if (pre.querySelector(".nx-match")) clearMatch();
        return;
      }

      /* OPENERS and CLOSERS are index-aligned, so the partner of an opener
         is CLOSERS[i] and the partner of a closer is OPENERS[i]. */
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

    /* Sync scroll between gutter and code, and reposition active-line overlay */
    scroll.addEventListener("scroll", function () {
      gutter.scrollTop = scroll.scrollTop;
      paint(); // recompute active-line top offset relative to new scrollTop
    });

    ta.addEventListener("input",  function () { pushUndo(); paint(); });
    ta.addEventListener("click",  paint);
    ta.addEventListener("keyup",  function (e) {
      if (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End") paint();
    });

    /* ── Key handling ───────────────────────────────────── */
    ta.addEventListener("keydown", function (e) {
      var s   = ta.selectionStart;
      var en  = ta.selectionEnd;
      var v   = ta.value;
      var mod = e.ctrlKey || e.metaKey;

      /* ── Shortcuts ───── */
      /* Escape closes the find bar from the textarea too, not only from the
         find inputs — otherwise the bar stays open with no way out but the
         close button. */
      if (e.key === "Escape" && find.classList.contains("is-open")) {
        e.preventDefault();
        closeFind();
        return;
      }
      /* Undo / redo — must come before the plain-letter shortcuts so that
         Ctrl+Y is not swallowed by anything else. */
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (mod && ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y")) {
        e.preventDefault();
        redo();
        return;
      }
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
      /* Word wrap — Alt+Z, the editor convention. */
      if (e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setWrap(!wrap);
        return;
      }
      if (mod && e.key === "/") {
        e.preventDefault();
        toggleComment(s, en, v);
        return;
      }

      /* ── Tab / Shift+Tab ── */
      if (e.key === "Tab") {
        e.preventDefault();
        if (s !== en) {
          /* Multi-char selection: indent/outdent block */
          var startLine = v.lastIndexOf("\n", s - 1) + 1;
          var block     = v.slice(startLine, en);
          var changed   = e.shiftKey
            ? block.replace(/^ {1,2}/gm, "")
            : block.replace(/^/gm, "  ");
          ta.value = v.slice(0, startLine) + changed + v.slice(en);
          ta.selectionStart = startLine;
          ta.selectionEnd   = startLine + changed.length;
        } else if (e.shiftKey) {
          /* No selection + Shift: outdent full current line */
          var lineStart2 = v.lastIndexOf("\n", s - 1) + 1;
          var lineEnd2   = v.indexOf("\n", s); if (lineEnd2 === -1) lineEnd2 = v.length;
          var line2      = v.slice(lineStart2, lineEnd2);
          var dedented   = line2.replace(/^ {1,2}/, "");
          var removed    = line2.length - dedented.length;
          ta.value = v.slice(0, lineStart2) + dedented + v.slice(lineEnd2);
          ta.selectionStart = ta.selectionEnd = Math.max(lineStart2, s - removed);
        } else {
          /* No selection: insert 2 spaces */
          ta.value = v.slice(0, s) + "  " + v.slice(en);
          ta.selectionStart = ta.selectionEnd = s + 2;
        }
        pushUndo();
        paint();
        return;
      }

      /* ── Enter — preserve indent, expand blocks ── */
      if (e.key === "Enter") {
        var ls     = v.lastIndexOf("\n", s - 1) + 1;
        var indent = (v.slice(ls, s).match(/^[ \t]*/) || [""])[0];
        var before = v[s - 1];
        var after  = v[s];
        e.preventDefault();

        /* Expand { } or ( ) */
        if ((before === "{" && after === "}") ||
            (before === "(" && after === ")") ||
            (before === "[" && after === "]")) {
          var ins = "\n" + indent + "  \n" + indent;
          ta.value = v.slice(0, s) + ins + v.slice(en);
          ta.selectionStart = ta.selectionEnd = s + indent.length + 3;
        } else {
          /* Python: indent after ':' */
          var extraPy = (COLON_INDENT[lang] && before === ":") ? "  " : "";
          /* JS/others: indent after opening bracket */
          var extraJS = (!COLON_INDENT[lang] && (before === "{" || before === "(" || before === "[")) ? "  " : "";
          var extra   = extraPy || extraJS;
          ta.value = v.slice(0, s) + "\n" + indent + extra + v.slice(en);
          ta.selectionStart = ta.selectionEnd = s + 1 + indent.length + extra.length;
        }
        pushUndo();
        paint();
        return;
      }

      /* ── Auto-close pairs ── */
      if (PAIRS[e.key] && s === en) {
        var next = v[s] || "";
        /* Don't auto-close if next char is an identifier char */
        if (/[\w"'`]/.test(next) && e.key !== "(" && e.key !== "{" && e.key !== "[") return;
        e.preventDefault();
        ta.value = v.slice(0, s) + e.key + PAIRS[e.key] + v.slice(en);
        ta.selectionStart = ta.selectionEnd = s + 1;
        pushUndo();
        paint();
        return;
      }

      /* ── Type-over closing char ── */
      if ((e.key === ")" || e.key === "]" || e.key === "}" ||
           e.key === '"' || e.key === "'") &&
          s === en && v[s] === e.key) {
        e.preventDefault();
        ta.selectionStart = ta.selectionEnd = s + 1;
        paint();
        return;
      }

      /* ── Backspace: remove auto-closed pair ── */
      if (e.key === "Backspace" && s === en && s > 0) {
        var ch = v[s - 1];
        if (PAIRS[ch] && v[s] === PAIRS[ch]) {
          e.preventDefault();
          ta.value = v.slice(0, s - 1) + v.slice(s + 1);
          ta.selectionStart = ta.selectionEnd = s - 1;
          pushUndo();
          paint();
          return;
        }
      }
    });

    /* ── Toggle line comment (Ctrl+/) ─────────────────── */
    function toggleComment(s, en, v) {
      var lineStart = v.lastIndexOf("\n", s - 1) + 1;
      var lineEnd   = v.indexOf("\n", en);
      if (lineEnd === -1) lineEnd = v.length;

      var lines = v.slice(lineStart, lineEnd).split("\n");
      var prefix = lang === "python" || lang === "py" ? "# " : "// ";

      var allCommented = lines.every(function (l) {
        return l.trimStart().startsWith(prefix.trim());
      });

      var changed = lines.map(function (l) {
        if (allCommented) {
          return l.replace(new RegExp("^([ \\t]*)" + prefix.replace(/\//g, "\\/").trim() + "\\s?"), "$1");
        }
        return l.replace(/^([ \t]*)/, "$1" + prefix);
      }).join("\n");

      ta.value = v.slice(0, lineStart) + changed + v.slice(lineEnd);
      ta.selectionStart = lineStart;
      ta.selectionEnd   = lineStart + changed.length;
      pushUndo();
      paint();
    }

    /* ── Word wrap ─────────────────────────────────────── */
    function setWrap(on) {
      wrap = !!on;
      host.classList.toggle("is-wrap", wrap);
      ta.setAttribute("wrap", wrap ? "soft" : "off");
      /* The gutter prints one number per *logical* line and the active-line
         overlay is positioned from a line index, so neither can track the
         visual rows a wrapped line produces.  CSS hides both in wrap mode
         rather than letting them drift out of step with the code. */
      paint();
    }

    /* ── Find / Replace ────────────────────────────────── */
    var findQ = find.querySelector(".nx-find-q");
    var findR = find.querySelector(".nx-find-r");
    var findCount = find.querySelector(".nx-find-count");

    /* runFind: recomputes matches. direction: +1=next, -1=prev, 0=just update count */
    function runFind(direction) {
      var q   = findQ.value;
      var prev = matches.length ? matchIdx : -1;
      matches  = [];
      if (q) {
        var i = 0;
        while ((i = ta.value.indexOf(q, i)) !== -1) {
          matches.push(i);
          i += q.length || 1;
        }
      }
      if (!matches.length) {
        matchIdx = 0;
        findCount.textContent = "0/0";
        return;
      }
      if (direction !== 0) {
        matchIdx = ((prev + direction) % matches.length + matches.length) % matches.length;
      } else {
        matchIdx = Math.min(matchIdx, matches.length - 1);
      }
      findCount.textContent = (matchIdx + 1) + "/" + matches.length;
      ta.focus();
      ta.setSelectionRange(matches[matchIdx], matches[matchIdx] + q.length);
      paint();
    }

    findQ.addEventListener("input", function () { matchIdx = 0; runFind(0); });
    findQ.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { runFind(e.shiftKey ? -1 : +1); }
      if (e.key === "Escape") { closeFind(); }
    });
    findR.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); runFind(+1); }
      if (e.key === "Escape") { closeFind(); }
    });

    /* openFind: always *opens* — never toggles.  Both the editor's own
       Ctrl+F and the screen-level shortcut in code-lab.js call this, and a
       toggling version closed the bar again the moment the second caller
       ran, because the event bubbles from the textarea to document. */
    function openFind(focusReplace) {
      find.classList.add("is-open");
      var target = focusReplace ? findR : findQ;
      target.focus();
      if (focusReplace && findQ.value) runFind(0);
    }

    function closeFind() {
      find.classList.remove("is-open");
      ta.focus();
    }

    function gotoLine(line, column) {
      var lines = ta.value.split("\n");
      var targetLine = Math.max(1, Math.min(lines.length, parseInt(line, 10) || 1));
      var targetColumn = Math.max(1, Math.min(lines[targetLine - 1].length + 1, parseInt(column, 10) || 1));
      var offset = 0;
      for (var i = 0; i < targetLine - 1; i++) offset += lines[i].length + 1;
      offset += targetColumn - 1;
      ta.setSelectionRange(offset, offset);
      scroll.scrollTop = Math.max(0, (targetLine - 3) * lineHeight());
      ta.focus();
      paint();
      return { line: targetLine, col: targetColumn };
    }

    find.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.act === "close") {
        find.classList.remove("is-open");
        ta.focus();
      } else if (b.dataset.act === "next") {
        runFind(+1);
      } else if (b.dataset.act === "prev") {
        runFind(-1);
      } else if (b.dataset.act === "all") {
        var q = findQ.value;
        var r = findR.value;
        if (q) {
          ta.value = ta.value.split(q).join(r);
          pushUndo();
          paint();
          runFind(0);
        }
      }
    });

    /* ── Public API ─────────────────────────────────────── */
    var api = {
      el:       host,
      textarea: ta,

      getValue: function () { return ta.value; },

      setValue: function (v) {
        ta.value = (v == null) ? "" : v;
        matchIdx = 0;
        matches  = [];
        /* A fresh document is a fresh history: undo must not walk back into
           the previous file's contents. */
        historyRevision += 1;
        undoStack = [snapshot()];
        redoStack = [];
        paintNow();
      },

      setLanguage: function (l) {
        lang = l;
        paintNow();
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

      /* ── Public find / replace / wrap / history ──────────
         These are the names screen controllers are allowed to call.
         `find()` and `replace()` open the bar and never close it, so they
         are safe to call from both the textarea handler and a document-level
         shortcut for the same keystroke. */
      find:        function () { openFind(false); },
      replace:     function () { openFind(true); },
      findText:    function (q) {
        findQ.value = q || "";
        matchIdx = 0;
        openFind(false);
        runFind(0);
      },
      closeFind:   closeFind,
      isFindOpen:  function () { return find.classList.contains("is-open"); },
      gotoLine:    gotoLine,

      toggleWrap:  function () { setWrap(!wrap); return wrap; },
      setWrap:     setWrap,
      isWrapped:   function () { return wrap; },

      undo: undo,
      redo: redo,
      canUndo: function () { return undoStack.length > 1; },
      canRedo: function () { return redoStack.length > 0; },
      historyRevision: function () { return historyOwner + ":" + historyRevision; },
      historyDepth: function () { return undoStack.length; }
    };

    api.setValue(opts.value || "");
    return api;
  }

  /* ── Register ───────────────────────────────────────────── */
  window.NXApp = window.NXApp || {};
  // Primary registration
  window.NXApp.IDEEditor = { create: create };
  // Backward-compat alias — Robotic Lab uses NXApp.CodeEditor
  window.NXApp.CodeEditor = { create: create, highlight: function (code, lang) {
    var HL = window.NXApp.IDEHighlight;
    if (HL) return HL.highlight(code, lang);
    /* Safe fallback: never return raw code — the caller inserts this into
       innerHTML, and unescaped HTML would render as real elements. */
    return String(code == null ? "" : code)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }};

})();
