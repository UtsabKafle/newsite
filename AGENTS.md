## Goal
- Complete mobile responsiveness and educational flow alignment across all 10 module chapter files (150 files).

## Constraints & Preferences
- All changes must be mobile-first with `lg:` breakpoints to preserve desktop appearance.
- Interactive Diagram must be positioned above Visual Learning in every chapter (educational flow: learn → explore → understand).
- Visual Learning content must be diagram-specific, describing interactions, observations, and key insights.
- Touch targets must be minimum 44×44px on mobile.
- Vocabulary tables must convert to stacked card layout on screens <640px (no horizontal scroll).
- Images must have `max-width:100%;height:auto` protection.
- Use only HTML5, CSS3, modern vanilla JS — no frameworks or libraries.

## Progress
### Done
- **Explorer-pack "Built for curious minds" 3 cards** — mobile layout changed to `flex-row` (icon left, text right) with reduced padding (`p-3 lg:p-5`), smaller icon (`w-8 h-8 lg:w-12 lg:h-12`), and reduced gaps to eliminate whitespace.
- **Builder-pack feature 3 cards** — same mobile compacting pattern applied.
- **Academy.html "Building confident builders" + "Interactive Tools" cards** — same mobile compacting pattern applied.
- **Chapter heading fix** — Module 1 chapter 1 heading changed from "How Computer Works" to "How Internet Works" (all 3 instances: `<title>`, `<meta description>`, `<h1>`).
- **Broken HTML fix** — Module 10 chapter 1 Fun Facts section had 5 nested `<div>` cards instead of siblings with missing content; restructured into proper 4-card grid with project-planning fun facts.
- **Responsive vocab table CSS** — Added `@media(max-width:640px)` CSS to all 150 chapter files converting tables to stacked card layout (labels: "Term:" / "Definition:", card styling).
- **Image protection** — Added `max-width:100%;height:auto` + `max-w-full` class to all 150 chapter files.
- **Touch target fixes** across all 150 chapter files:
  - "Back to Module Overview" text links — added `py-2` padding (~36px+ touch area)
  - "Show Answers" buttons — changed `py-2.5` to `py-3` (~44px)
  - Knowledge Check radio labels — added `py-2` padding
  - `btn-primary` buttons — normalized `py-2.5` to `py-3`
- **Product pages fixed** (9 files: academy, explorer-pack, builder-pack, ai-systems, enterprise, lms, saas-tools, school-systems, index.html) — added responsive table CSS + image `max-width` + `overflow-wrap:break-word`.
- **Visual Learning sections added** to all 126 chapters in modules 2-10 that were missing them — each section is diagram-specific with title, description of what it shows, interactions to explore, and key insight. Content covers 139 diagram topics across all modules.
- **Interactive Diagram + Visual Learning merged** into one unified section across all 140 chapter files that had both sections (single `<section>` with diagram button + `<hr>` separator + visual learning content below it). The `text-center` class was removed from the glass-panel to accommodate the new content layout.
- **Chapter Navigation normalized** across all 139 chapter files to a uniform structure:
  - All use `<h2 class="... lesson-heading">` heading (converted from `<p>` uppercase heading)
  - All links inside the glass-panel (no footer/border pattern)
  - Chapter 1: `<span></span>` + Back to Module Overview + Next button
  - Chapters 2-13: Previous link + Back to Module Overview + Next button (with chapter title)
  - Chapter 14: Previous link + Back to Module Overview (no Next)
  - Fixed 5 files (module6 ch10-14) that were missing `<section>` wrapper around the nav
  - Removed duplicate "Back to Module Overview" links and the footer "Consica Academy" label
- **Diagram dark/light theme toggle** — Added across all ~140 diagram files (via shared `diagram-engine.js` + `diagram-base.css`):
  - Light theme CSS variables and overrides in `diagram-base.css` (`[data-theme="light"]`) — covers all surface, text, border, glass, shadow, and action-bar styles
  - Theme toggle button in the action bar of every diagram (reads/writes `localStorage('consica-theme')`, inherits main-site preference)
  - SVG component colors (backgrounds, text, connections, icons, markers) are theme-aware via `DIAGRAM_THEMES` palette lookup in `diagram-engine.js`
  - Re-renders diagram on toggle when in learn/explore mode
  - No changes needed to individual `index.html` diagram wrappers — everything is in the shared engine/CSS
  - **Inline-style text color fix** — Added `[style*="color:#..."]` CSS attribute selectors to override hardcoded JS inline text colors (e9e8f0, 94a3b8, cbd5e1, 475569, f8fafc) with light-theme equivalents; also converted builder panel backgrounds/borders from rgba(255,255,255) to rgba(0,0,0) for light theme
- **Diagram performance + accessibility + mobile** across diagram engine:
  - RAF loop caching (`_pulseActiveComponent` caches `.component` Nodelist, skips on unchanged index; `_updateLiveMetrics` skips DOM writes when values unchanged)
  - Bezier Horner polynomial optimization (6 multiplications + 5 additions per dot vs 12+8 originally)
  - `destroy()` method (cancels RAF, removes document listeners, clears caches)
  - ARIA labels, `aria-live="polite"`, `role="alertdialog"`, `:focus-visible` styles
  - Reduced-motion `@media(prefers-reduced-motion)` covering all CSS keyframe animations
  - Pinch-to-zoom + 1-finger touch pan on SVG; responsive CSS for `<600px`/`<420px`
  - Event delegation for play/control buttons (fixes null-ref crashes)
  - Dark mode animation wrapper (overrides `cfg.animate` to reapply theme palette every frame, fixing play-button color flash)
- **Auto challenges** — 63 boilerplate diagrams (modules 6-10) converted to `engine.buildAutoChallenge(container)` which generates quiz/sequence challenges from component data; 8 custom challenges preserved; fallback for <2 components
- **Component SVG icon/text polish**:
  - Icon circle background now uses theme palette `pal2.iconBg` (was hardcoded `#0959C8`); icon moved 4px higher for 5px gap vs text
  - Default marker centered at `cx+cw/2` (was left-aligned `cx+22`), uses `pal2.markerBg`, reduced r=14
  - Component stroke uses `this._pal().compStroke` (was hardcoded `#2a3a55`, fixing light-theme appearance, including cylinder top stroke)
- **Play button animation fix** — Eliminated SVG `cloneNode(true)` in `_initZoomPan` which was breaking `_flowDots` element references (all flow dots pointed to detached DOM nodes, making `_updateFlowDots` invisible). Replaced with tracked listener removal: `zoomWheel`, `zoomMousedown`, `zoomDblclick`, `zoomTouchstart`, `zoomTouchmove` handlers stored in `this._listeners` and removed before re-adding on re-init. Also set initial `transform` on packet flow dots and initial `cx`/`cy` on trailing dots so they appear at connection start positions (not top-left) before Play is pressed.
- **Architectural redesign: Self-contained diagrams** — Converted 138 of 168 diagrams from shared-engine wrappers to fully self-contained premium interactive experiences:
  - Each diagram has its own index.html (~9 KB), styles.css (~17 KB), script.js (~23-45 KB) — zero imports from `shared/`
  - 60 FPS RAF animation loops, bezier data flow, canvas particles, theme toggle, speed slider, info panel, completion overlay, loading skeleton, error boundary
  - 28 new diagrams created in modules 6 & 8 (Software Development + Networking topics, each had 14 new)
  - Module 1 diagram-01 (Internet Highway) is the reference implementation: world map, 13 nodes, 10 cities, canvas particles, 3-layer toggle, compass rose
- **Deleted 165 orphaned backup files** (110 `.bak` + 55 `.bak2`) from modules 7-10
- **Removed dead code** from shared engine: `buildClickExplorer()` (~60 lines), `_getIconChar()` (~45 lines), `@keyframes celebrationPulse` CSS
- **Backfilled missing data** — `deeperDive` + `advancedConcept` fields for all 14 module 7 diagrams (42 component objects)
- **Loading skeleton** — Added to all 140 diagram `index.html` files with shimmer animation + fade-out on load
- **Speed controller upgrade** — Button-based → range slider (0.25×–4×) in `diagram-engine.js` + `diagram-base.css`
- **Created `shared/scripts/diagram-premium.js`** — Utilities for world map builder, canvas particles, completion overlay, bezier interpolation, layer toggle (for diagrams that still used shared engine)
- **Module 10 grand capstone converted** — Upgraded with packet flow animation, custom animate callback, enhanced layout/styling
- **Converted remaining 30 wrapper diagrams** (modules 6 website development, 8 Scratch, 3 diag-14 troubleshooting, 10 diag-14 grand capstone) — all now fully self-contained with zero shared dependencies
- **Fixed 3 broken module 7 diagrams** — diag-12 (Cloud Security, missing script.js), diag-13 (Mobile Security, empty dir), diag-14 (Future Security, empty dir) — all created with topic-appropriate content
- **Module 1 diagram-09 (Undersea Cables) coordinate bug** — repeater node x/y were quoted strings `"410"`/`"50"` causing string concatenation in bezier math; fixed to numeric
- **Module 1 diagram-09 icon rendering fix** — added emoji font-family + 22px to `.node-icon` CSS; swapped buoy (🧭→⚓ anchor) and data (📊→💾 floppy) for universal emoji support
- **Module 2 full premium upgrade** — All 14 diagrams enhanced with: color-coded node categories (input=blue, process=amber, output=green, storage=purple), canvas particle backgrounds, hover tooltips, bezier curve connections, sidebar info panel, completion concept cards, 5 custom per-diagram animations
- **Diagram margin fix** — Set diagram max-width to 1600px matching chapters to eliminate excessive whitespace
- **Module 2 zoom+pan** — Added SVG zoom group, pinch-to-zoom, touch pan, mouse wheel, zoom controls to all 14 module 2 diagrams
- **Module 1 zoom+pan** — Same zoom/pan implementation added to all 14 module 1 diagrams (both patterns: standard diagrams 2-14 and world-map diagram-01)
- **Module 2 all 14 diagrams upgraded** — converted from basic text-rectangle template to full premium experience:
  - **Node icons**: each SVG node has a topic-specific emoji icon (⌨️, ⚙️, 🖥️, 💾, etc.)
  - **Color-coded categories**: input (blue), process (amber), output (green), storage (purple) via CSS variables
  - **Canvas particle background**: 50 floating particles with resize observer for ambient visual quality
  - **Tooltip on hover**: shows node description near cursor without blocking diagram
  - **Bezier curve connections**: straight lines replaced with quadratic bezier curves with connection labels
  - **Sidebar info panel**: right-side panel (desktop) / inline section (mobile) that doesn't obstruct the SVG
  - **Completion concept cards**: per-node description cards in the completion overlay instead of bare key names
  - **5 custom per-diagram animations**: IPO (4-dot bezier loop), CPU (fetch-decode-execute cycle), Binary (bit toggling), Communication (cubic bezier packet), Boot (timeline progress + checkmark), Future Computing (glow scan)

### In Progress
- (none)

### Blocked
- (none)

## Key Decisions
- Removed ALL shared engine dependencies from all 168 diagrams — each is fully self-contained with zero imports
- Shared engine files (`diagram-engine.js`, `diagram-base.css`, `icons.js`, `diagram-premium.js`) kept in `shared/` for reference, but no active diagram references them
- Google Fonts (Inter) is the only external dependency — no CDN resources
- Consistent architectural pattern: CSS variables for theming, RAF animation, bezier data flow, canvas particles, clickable SVG nodes, custom challenge system, completion overlay, loading skeleton, error boundary
- Module 7 broken diagrams (12–14) created using module 7 custom-GV format (NODES array, CHALLENGES with q/o/a fields, zone-based SVG painting) — matches existing HTML/CSS patterns already in place
- Node.js preferred over Python for JS data extraction (avoids PowerShell emoji escaping issues, can eval() JS object literals directly)

## Next Steps
1. User can request further content tuning or mobile layout adjustments for any specific section/page.
2. Phase 3 (RTC / Collaboration) — WebSocket server, shared state, teacher presenter mode, live annotations.

## Critical Context
- **168 total diagram directories** across 10 modules; **all 168 fully self-contained** — zero shared engine dependencies
- Shared engine files still exist at `shared/` paths but no diagram references them (kept for reference)
- Module 7 broken diagrams fixed: diagram-12 (cloud-security) script.js created, diagram-13 (mobile-security) and diagram-14 (future-security) fully created with topic-appropriate content
- Module 1 diagram-01 (Internet Highway) is the reference self-contained implementation
- Module 1 diagram-09 (Undersea Cables) uses custom SVG + canvas particles; had string-coordinate bug in repeater node (fixed) and icon rendering issue resolved with emoji font-family + universally-supported emoji (⚓ anchor, 💾 floppy)
- Each self-contained diagram includes: 5-6 interactive SVG nodes with info panel, RAF animation loop at 60 FPS, speed slider (0.25×–4×), dark/light theme, 5-10 MCQ challenges, completion overlay, loading skeleton, error boundary, accessibility, zoom/pan with pinch-to-zoom (modules 1-2)
- The `scrollToVocabulary()` function (defined in `shared/utils/dom.js`) provides smooth-scroll with highlight animation — already included in all chapters.
- Some chapter style blocks are minified (no spaces); regex replacements must match exact no-space format.
- Module overview pages (e.g., `how-computer-works.html`, `computer-assembly.html`, `mini-projects.html`) were intentionally not given visual-learning sections — they are navigation/overview pages, not lesson content.
- Chapter filenames use NO leading zeros for single-digit chapters (e.g., `chapter-2-how-devices-connect.html`, not `chapter-02-...`).
- `module5/chapter-14-future-of-apps.html` has no Chapter Navigation section (pre-existing anomaly).

## Relevant Files
- `C:\Users\badhi\AppData\Local\Temp\opencode\visual_learning_content.py` — content map for modules 1-7 diagram-specific visual learning text (97 entries).
- `C:\Users\badhi\AppData\Local\Temp\opencode\visual_learning_modules_8_10.py` — content map for modules 8-10 (42 entries).
- `C:\Users\badhi\AppData\Local\Temp\opencode\insert_visual_learning.py` — script that inserted visual-learning sections into 126 chapter files.
- `C:\Users\badhi\AppData\Local\Temp\opencode\fix_responsive.py` — added responsive vocab table CSS + image max-width to all chapters.
- `C:\Users\badhi\AppData\Local\Temp\opencode\fix_touch_targets.py` — fixed touch target sizes across 150 files.
- `C:\Users\badhi\AppData\Local\Temp\opencode\convert_wrappers.py` (31 KB) — Python conversion script used for 30 wrapper diagrams — extracts `var components`/`var connections` data, generates self-contained script.js/index.html/styles.css.
- `C:\Users\badhi\AppData\Local\Temp\opencode\fix_module3.js` (15 KB) — Node.js script for module 3 diagram-14 conversion (handles unquoted JS object keys).
- All 10 module lesson directories (`module1/` through `module10/`) — each with `chapters/` and `diagrams/` subdirectories.
- `C:\Users\badhi\AppData\Local\Temp\opencode\gen_module2.js` (30 KB) — Node.js generator script for module 2 enhancement: extracts NODES/CONNS/CHALLENGES from old template, adds icons/colors/labels, generates premium self-contained files with particles/tooltips/bezier/sidebar/completion-cards.

## Consica Labs web design system (read before touching any page)

- The site shares one design system with ai.consicalabs.com: Poppins only, white or near-black ground, ink text, soft tinted cards, hairlines, black pill buttons with a gold edge, and dotted ink drawings made in code. Tokens and every component live in `shared/lab/css/site.css`. Type is in rem with a little screen width mixed in, so it follows the reader's own text size and zoom.
- Generated pages (home, products hub, seven products, academy, packs, module pages, services, about (with the team), AI Lab, contact, privacy, tools hub, terms, 404): edit `tools/lab/data.mjs` (content), `parts.mjs` (shared components), `home.mjs`, `inner.mjs`, `company.mjs`, `course.mjs`, `shell.mjs` (header, menus, footer), then run `node tools/lab/build.mjs`. Never hand-edit those HTML files. The build also writes `sitemap.xml`, the manifest and `shared/lab/js/search.js`, the list behind the search icon.
- Chapters, diagrams and tools are re-rendered in place by `node tools/lab/lessons.mjs` (idempotent). Run it after changing the header, the footer or the reader.
- `shared/lab/js/site.js` holds all shared behaviour: theme (`consica-theme`, follows the device until someone chooses), header, menus, search, contact form, and the motion on cards, lines, quotes and the home page islands.
- Drawings: `shared/lab/art/plates/`. `press.js` and `parts.js` are the engine shared with the AI site, `products.js` has the products and their islands, `company.js` the company pages, `academy.js` the packs and modules. A page shows one with `plate('name')` from `layout.mjs`, which also loads the right files. Workers do the slow half; without them the page draws by itself.
- Fonts are served from `shared/lab/fonts`. Nothing on the generated pages or chapters loads from another company; keep it so, or update the Privacy page.
- Icons and the share picture: `NODE_PATH=<dir with @napi-rs/canvas> node tools/lab/brand-assets.cjs`.
- Before pushing: `node tools/lab/check-links.mjs` must only report the known gaps (`photo.jpg` sample text, `diag-test.html`, module8 `diagram-10-lan-wan/script.js`).
- Content: only what exists. No invented testimonials, open roles, research projects, percentages or slogans. `team.html` and `careers.html` only lead on to the pages that replaced them.
- Products: `own: true` in `data.mjs` marks our own (NEBians, Consica Academy, with the AI models beside them); the rest show under Systems we build. NEBians facts come from its public site.
- Layout: no hairline rows, no heading beside an empty column, no plain tables. A heading sits above what it holds. Use `cards` when there is a drawing, `set`/`cols`/`numbered` (joined tiles: 4px gaps, 8px inside corners, 26px outside), `tags` for short words, `balls` for release sizes, `closing` for the last panel.
- Search: one icon (also `/` and Ctrl K) opens a panel with tabs and tiles; its list is `shared/lab/js/search.js`, written by the build.
- AI Lab: models, releases and articles are lists in `data.mjs` (`MODELS`, `RELEASES`, `RESEARCH`). When ai.consicalabs.com ships a model, add it there and rebuild.
- Home hero: words on the left, seven islands joined by bridges on the right, product names underneath. It stays one screen tall.
- The top bar shows the mark alone, never the full name. Check pages at 1024 to 1200 pixels too: buttons stay side by side and no label wraps.
- Bans: no box shadows, no gradients, no emojis, no live badges, no taglines or helper text, no dashes as punctuation in copy.

## Academy pages

- Module overviews (10 Explorer modules) come from `tools/lab/course.json`, the 7 Builder Pack modules from `tools/lab/builder-data.mjs`. Edit those, never the HTML.
- Chapters keep their original `<section>` bodies; `chapterPage` in `course.mjs` wraps them in the reader, and `keepStyle` filters their extra CSS. `shared/lab/css/course.css` gives the old class names the site's colours.
- Tailwind is compiled, not loaded from a CDN: `shared/lab/css/utilities.css`. Rebuild with `npx @tailwindcss/cli -i tools/lab/tw.css -o shared/lab/css/utilities.css --minify` (install the CLI elsewhere if the repo's node_modules fails, and point `@source` at `products/courses/lessons`).
- `shared/lab/js/course.js`: progress in localStorage (`consica-progress`), vocabulary cards, interactive quiz with score.
- Diagrams get `shared/lab/css/diagram.css` and a bar back to their module; tools get `shared/lab/css/tool.css` and a Tools pill.
- Preview: https://nikithamal.github.io/consica-labs-preview/ (repo NikitHamal/consica-labs-preview, Pages from main). UtsabKafle/newsite Pages is locked to master and the github-pages environment rejects the NikitHamal branch, so `pages.yml` is manual only. Refresh the preview by copying the tracked site files (no old/, node_modules/, Django files) into that repo and pushing.
