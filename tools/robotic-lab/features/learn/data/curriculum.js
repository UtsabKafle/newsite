/* ============================================================
   NEXORA · Data / Learn curriculum index
   ------------------------------------------------------------
   Subject registry + lesson lookup. Subject content files
   register themselves into NXLearn.register(subjectId, modules).
   Keeping the index separate from content keeps every subject
   independently maintainable.
   ============================================================ */

(function () {
  "use strict";

  var SUBJECTS = [
    {
      id: "html",
      name: "HTML",
      icon: "code",
      hue: "var(--text-2)",
      tag: "Web foundation",
      blurb: "Structure the content of every web page — elements, attributes, media, forms and semantics.",
      runtime: "web"
    },
    {
      id: "css",
      name: "CSS",
      icon: "layers",
      hue: "var(--text-2)",
      tag: "Design & layout",
      blurb: "Turn plain markup into designed interfaces with the box model, Flexbox, Grid and animation.",
      runtime: "web"
    },
    {
      id: "javascript",
      name: "JavaScript",
      icon: "zap",
      hue: "var(--text-2)",
      tag: "Interactivity",
      blurb: "Make pages think and react — logic, the DOM, events, data and asynchronous code.",
      runtime: "web"
    },
    {
      id: "python",
      name: "Python",
      icon: "terminal",
      hue: "var(--text-2)",
      tag: "Programming",
      blurb: "A readable, general-purpose language for automation, data, AI and hardware projects.",
      runtime: "python"
    },
    {
      id: "ai",
      name: "Artificial Intelligence",
      icon: "cpu",
      hue: "var(--accent)",
      tag: "Intelligence",
      blurb: "How machines learn from data — models, neural networks, LLMs, prompting and AI ethics.",
      runtime: "concept"
    },
    {
      id: "robotics",
      name: "Robotics",
      icon: "chip",
      hue: "var(--text-2)",
      tag: "Hardware",
      blurb: "Electronics, Arduino and real components — see it, identify it, wire it, program it.",
      runtime: "hardware"
    }
  ];

  var modulesBySubject = {};   /* id -> [ {name, lessons:[...]} ] */
  var lessonIndex = {};        /* "subject/slug" -> lesson */
  var orderBySubject = {};     /* id -> [lesson] flattened */

  var API = {
    subjects: SUBJECTS,

    subject: function (id) {
      return SUBJECTS.filter(function (s) { return s.id === id; })[0] || null;
    },

    register: function (subjectId, modules) {
      modulesBySubject[subjectId] = modules;
      var flat = [];
      modules.forEach(function (mod) {
        mod.lessons.forEach(function (l) {
          l.subject = subjectId;
          l.module = mod.name;
          l.id = subjectId + "/" + l.slug;
          lessonIndex[l.id] = l;
          flat.push(l);
        });
      });
      orderBySubject[subjectId] = flat;
    },

    modulesOf: function (subjectId) { return modulesBySubject[subjectId] || []; },
    lessonsOf: function (subjectId) { return orderBySubject[subjectId] || []; },
    lesson: function (id) { return lessonIndex[id] || null; },

    neighbours: function (id) {
      var l = lessonIndex[id];
      if (!l) return { prev: null, next: null };
      var list = orderBySubject[l.subject] || [];
      var i = list.indexOf(l);
      return { prev: i > 0 ? list[i - 1] : null, next: i < list.length - 1 ? list[i + 1] : null };
    },

    /* Global search across subjects, modules, lessons and components */
    search: function (q) {
      var query = String(q || "").trim().toLowerCase();
      if (query.length < 2) return [];
      var out = [];

      Object.keys(lessonIndex).forEach(function (id) {
        var l = lessonIndex[id];
        var hay = (l.title + " " + (l.summary || "") + " " + l.module + " " + (l.keywords || "")).toLowerCase();
        var i = hay.indexOf(query);
        if (i !== -1) {
          out.push({
            kind: "Lesson", id: id, title: l.title,
            subject: API.subject(l.subject).name, module: l.module,
            desc: l.summary || "", score: i + (l.title.toLowerCase().indexOf(query) === 0 ? -50 : 0),
            href: "#/learn/" + l.subject + "/" + l.slug
          });
        }
      });

      var LC = window.NXLearn.components;
      if (LC) {
        LC.list().forEach(function (c) {
          var hay = (c.name + " " + c.category + " " + (c.purpose || "")).toLowerCase();
          if (hay.indexOf(query) !== -1) {
            out.push({
              kind: "Component", id: c.id, title: c.name,
              subject: "Robotics", module: c.category, desc: c.purpose || "",
              score: 5, href: "#/learn/explore/" + c.id
            });
          }
        });
      }

      return out.sort(function (a, b) { return a.score - b.score; }).slice(0, 24);
    }
  };

  window.NXLearn = window.NXLearn || {};
  window.NXLearn.curriculum = API;
  window.NXLearn.register = API.register;
})();
