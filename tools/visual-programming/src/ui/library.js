import { escapeHtml } from "./dom.js";
import { icon } from "./icons.js";
import { renderBlockCard, initBlockTooltips, hideBlockTooltipNow } from "./block-card.js";
import { fuzzyIncludes } from "../core/block-registry.js";
import { producedType, typeMatches } from "../core/connection-engine.js";

const FAVORITES_KEY = "nexora-vbp:favorites";
const RECENT_KEY = "nexora-vbp:recent";
const REUSABLE_KEY = "nexora-vbp:my-blocks";
const COLLAPSED_KEY = "nexora-vbp:library-collapsed";
const RECENT_LIMIT = 12;

export class LibraryView {
  constructor(element, registry, { onAddBlock, onAddReusable, onSelectBlock, onClose, requestConfirm, onNotify } = {}) {
    this.element = element;
    this.registry = registry;
    this.onAddBlock = onAddBlock;
    this.onAddReusable = onAddReusable;
    this.onSelectBlock = onSelectBlock;
    this.onClose = onClose;
    this.requestConfirm = requestConfirm;
    this.onNotify = onNotify;
    this.mode = "blocks";
    this.query = "";
    this.category = "all";
    this.dropdownOpen = false;
    this.favorites = readArray(FAVORITES_KEY);
    this.recent = readArray(RECENT_KEY);
    this.reusable = readReusable();
    this.collapsed = readCollapsed();
    this.project = null;
    this.#mount();
  }

  #mount() {
    this.element.innerHTML = `
      <header class="nx-panel-head nx-library-head">
        <div class="nx-panel-head__title nx-library-head__title">
          <h2 class="nx-panel-title" data-library-title>Block Library</h2>
          <p class="nx-panel-subtitle nx-library-subtitle" data-library-subtitle title="">Search and add blocks</p>
          <p class="nx-library-count" data-library-count role="status" aria-live="polite"></p>
        </div>
        <div class="nx-library-head__actions">
          <span class="nx-badge nx-library-lang" data-library-lang hidden></span>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm nx-desktop-only" type="button" data-library-collapse aria-label="Collapse block library" title="Collapse panel">${icon("chevronUp")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm nx-mobile-only" type="button" data-library-close aria-label="Close block library">${icon("close")}</button>
        </div>
      </header>
      <div class="nx-library-tools">
        <div class="nx-library-mode" role="tablist" aria-label="Library view">
          <button class="nx-segment is-active" type="button" data-library-mode="blocks" role="tab" id="nx-library-tab-blocks" aria-controls="nx-library-panel-blocks" aria-selected="true">${icon("blocks")} Blocks</button>
          <button class="nx-segment" type="button" data-library-mode="outline" role="tab" id="nx-library-tab-outline" aria-controls="nx-library-panel-outline" aria-selected="false" tabindex="-1">${icon("list")} Outline</button>
        </div>
      </div>
      <div class="nx-library-search-row" data-library-search-row>          <label class="nx-search nx-search--grow" data-library-search-wrap>
            ${icon("search")}
            <span class="nx-sr-only">Search blocks. Press slash to focus.</span>
            <input type="search" placeholder="Search blocks…  ( / )" autocomplete="off" data-library-search aria-describedby="nx-library-result-count">
            <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm nx-library-clear" type="button" data-library-clear aria-label="Clear search (Escape)" hidden>${icon("close")}</button>
          </label>
        <div class="nx-library-dropdown-wrap" data-library-dropdown-wrap>
          <button class="nx-library-dropdown-trigger" type="button" data-library-dropdown-trigger aria-haspopup="menu" aria-expanded="false" title="Filter by category">
            ${icon("filter")} <span data-library-dropdown-label>All blocks</span> ${icon("down")}
          </button>
          <div class="nx-library-dropdown" data-library-dropdown role="menu" aria-label="Block categories" hidden></div>
        </div>
      </div>
      <div class="nx-panel-body nx-library-list" data-library-content role="tabpanel" id="nx-library-panel-blocks" aria-labelledby="nx-library-tab-blocks" tabindex="0"></div>
      <footer class="nx-library-foot" data-library-foot>
        <span data-library-foot-hint>Drag the grip to canvas · <kbd class="nx-kbd">/</kbd> search · <kbd class="nx-kbd">Enter</kbd> add</span>
        <button class="nx-library-foot__clear" type="button" data-library-clear-filter hidden>Clear filter</button>
      </footer>`;

    this.title = this.element.querySelector("[data-library-title]");
    this.subtitle = this.element.querySelector("[data-library-subtitle]");
    this.countLine = this.element.querySelector("[data-library-count]");
    this.langBadge = this.element.querySelector("[data-library-lang]");
    this.searchWrap = this.element.querySelector("[data-library-search-wrap]");
    this.searchRow = this.element.querySelector("[data-library-search-row]");
    this.searchInput = this.element.querySelector("[data-library-search]");
    this.content = this.element.querySelector("[data-library-content]");
    this.dropdownTrigger = this.element.querySelector("[data-library-dropdown-trigger]");
    this.dropdown = this.element.querySelector("[data-library-dropdown]");
    this.dropdownWrap = this.element.querySelector("[data-library-dropdown-wrap]");
    this.dropdownLabel = this.element.querySelector("[data-library-dropdown-label]");
    this.clearButton = this.element.querySelector("[data-library-clear]");
    this.foot = this.element.querySelector("[data-library-foot]");
    this.clearFilterButton = this.element.querySelector("[data-library-clear-filter]");
    initBlockTooltips(this.element);

    // "/" focuses search from anywhere (unless typing in a field).
    this.boundSlash = (event) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      event.preventDefault();
      this.focusSearch();
    };
    document.addEventListener("keydown", this.boundSlash);

    this.searchInput.addEventListener("input", () => {
      this.query = this.searchInput.value;
      this.#syncClearButton();
      this.#renderContent({ preserveScroll: true });
    });

    this.searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.searchInput.value) {
        event.stopPropagation();
        this.query = "";
        this.searchInput.value = "";
        this.#syncClearButton();
        this.#renderContent({ preserveScroll: true });
      }
    });

    this.clearButton.addEventListener("click", () => {
      this.query = "";
      this.searchInput.value = "";
      this.#syncClearButton();
      this.#renderContent({ preserveScroll: true });
      this.searchInput.focus();
    });

    this.clearFilterButton?.addEventListener("click", () => {
      this.query = "";
      this.searchInput.value = "";
      this.category = "all";
      this.#syncClearButton();
      this.#renderMode({ preserveScroll: true });
      this.searchInput.focus();
    });

    this.dropdownTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      this.#setDropdown(!this.dropdownOpen);
      if (this.dropdownOpen) {
        queueMicrotask(() => this.dropdown.querySelector("[data-library-dropdown-item].is-active")?.focus()
          ?? this.dropdown.querySelector("[data-library-dropdown-item]")?.focus());
      }
    });

    document.addEventListener("click", () => {
      this.#setDropdown(false);
    });

    // Closing the menu on focus-leave keeps keyboard users from stranding it open.
    this.dropdownWrap.addEventListener("focusout", (event) => {
      if (!this.dropdownWrap.contains(event.relatedTarget)) this.#setDropdown(false);
    });

    this.dropdown.addEventListener("keydown", (event) => {
      const items = [...this.dropdown.querySelectorAll("[data-library-dropdown-item]")];
      const current = items.indexOf(document.activeElement);
      if (event.key === "Escape") {
        event.preventDefault();
        this.#setDropdown(false);
        this.dropdownTrigger.focus();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!items.length) return;
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const next = items[(current + delta + items.length) % items.length];
        next?.focus();
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        (event.key === "Home" ? items[0] : items[items.length - 1])?.focus();
      } else if (event.key.length === 1 && /[\w]/.test(event.key)) {
        // Type-ahead: jump to the next item starting with the typed letter.
        const letter = event.key.toLowerCase();
        const ordered = current >= 0 ? [...items.slice(current + 1), ...items.slice(0, current + 1)] : items;
        const match = ordered.find((item) => (item.textContent ?? "").trim().toLowerCase().startsWith(letter));
        if (match) {
          event.preventDefault();
          match.focus();
        }
      } else if ((event.key === "Enter" || event.key === " ") && document.activeElement instanceof HTMLElement) {
        const focused = document.activeElement.closest("[data-library-dropdown-item]");
        if (focused instanceof HTMLElement) {
          event.preventDefault();
          this.category = focused.dataset.libraryDropdownItem;
          this.#setDropdown(false);
          this.#renderContent();
          this.dropdownTrigger.focus();
        }
      }
    });

    this.element.addEventListener("click", async (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const close = target?.closest("[data-library-close],[data-library-collapse]");
      if (close) {
        hideBlockTooltipNow();
        this.onClose?.();
        return;
      }
      const mode = target?.closest("[data-library-mode]");
      if (mode instanceof HTMLElement) {
        this.mode = mode.dataset.libraryMode;
        this.#renderMode();
        return;
      }
      const dropdownItem = target?.closest("[data-library-dropdown-item]");
      if (dropdownItem instanceof HTMLElement) {
        this.category = dropdownItem.dataset.libraryDropdownItem;
        this.#setDropdown(false);
        this.#renderContent();
        return;
      }
      const favorite = target?.closest("[data-library-favorite]");
      if (favorite instanceof HTMLElement) {
        this.toggleFavorite(favorite.dataset.libraryFavorite);
        return;
      }
      const add = target?.closest("[data-library-add]");
      if (add instanceof HTMLElement) {
        this.#addBlock(add.dataset.libraryAdd);
        return;
      }
      const sectionToggle = target?.closest("[data-library-section-toggle]");
      if (sectionToggle instanceof HTMLElement) {
        const key = sectionToggle.dataset.librarySectionToggle;
        if (key) this.#toggleSection(key);
        return;
      }
      const clearRecent = target?.closest("[data-library-clear-recent]");
      if (clearRecent instanceof HTMLElement) {
        this.recent = [];
        writeArray(RECENT_KEY, this.recent);
        this.#renderContent({ preserveScroll: true });
        return;
      }
      const browseAll = target?.closest("[data-library-browse-all]");
      if (browseAll instanceof HTMLElement) {
        this.category = "all";
        this.query = "";
        if (this.searchInput) this.searchInput.value = "";
        this.#syncClearButton();
        this.#renderMode();
        return;
      }
      const reusableAdd = target?.closest("[data-library-reusable-add]");
      if (reusableAdd instanceof HTMLElement) {
        const item = this.reusable.find((entry) => entry.id === reusableAdd.dataset.libraryReusableAdd);
        if (item) this.onAddReusable?.(structuredClone(item.payload), item);
        return;
      }
      const reusableRename = target?.closest("[data-library-reusable-rename]");
      if (reusableRename instanceof HTMLElement) {
        this.#renameReusable(reusableRename.dataset.libraryReusableRename);
        return;
      }
      const reusableDuplicate = target?.closest("[data-library-reusable-duplicate]");
      if (reusableDuplicate instanceof HTMLElement) {
        this.#duplicateReusable(reusableDuplicate.dataset.libraryReusableDuplicate);
        return;
      }
      const reusableRemove = target?.closest("[data-library-reusable-remove]");
      if (reusableRemove instanceof HTMLElement) {
        const item = this.reusable.find((entry) => entry.id === reusableRemove.dataset.libraryReusableRemove);
        const confirmed = item && this.requestConfirm
          ? await this.requestConfirm({
              title: "Delete reusable flow?",
              message: `Delete “${item.name}” from My Blocks? This cannot be undone.`,
              confirmLabel: "Delete flow",
              danger: true
            })
          : true;
        if (!confirmed) return;
        this.reusable = this.reusable.filter((entry) => entry.id !== reusableRemove.dataset.libraryReusableRemove);
        writeReusable(this.reusable);
        this.#renderContent({ preserveScroll: true });
        return;
      }
      const outlineBlock = target?.closest("[data-library-outline-block]");
      if (outlineBlock instanceof HTMLElement) {
        this.onSelectBlock?.(outlineBlock.dataset.libraryOutlineBlock, { reveal: true });
        return;
      }
    });

    this.element.addEventListener("keydown", (event) => {
      const modeTab = event.target instanceof Element ? event.target.closest("[data-library-mode]") : null;
      if (modeTab instanceof HTMLElement && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const tabs = [...this.element.querySelectorAll("[data-library-mode]")];
        const index = tabs.indexOf(modeTab);
        let next = null;
        if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
        else if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
        else next = event.key === "Home" ? tabs[0] : tabs[tabs.length - 1];
        if (next instanceof HTMLElement) {
          next.focus();
          this.mode = next.dataset.libraryMode;
          this.#renderMode();
        }
        return;
      }
      // Buttons handle their own Enter/Space. Only the card body itself
      // (article[data-library-block]) should add on Enter — this fixes the
      // old bug where pressing Enter on the ★ favorite button also added it.
      if (event.target instanceof Element && event.target.closest("button")) return;
      const block = event.target instanceof Element ? event.target.closest("[data-library-block]") : null;
      if (!(block instanceof HTMLElement)) return;
      if (event.target !== block) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        this.#addBlock(block.dataset.libraryBlock);
      }
    });
  }

  destroy() {
    if (this.boundSlash) document.removeEventListener("keydown", this.boundSlash);
  }

  render(project) {
    this.project = project;
    const file = project.files.find((candidate) => candidate.id === project.activeFileId);
    if (this.mode !== "blocks" && this.mode !== "outline") this.mode = "blocks";
    if (file) {
      this.title.textContent = "Block Library";
      this.subtitle.textContent = file.path;
      this.subtitle.title = `${file.language.toUpperCase()} · ${file.path}`;
      if (this.langBadge) {
        this.langBadge.hidden = false;
        this.langBadge.textContent = file.language.toUpperCase();
      }
    } else {
      this.title.textContent = "Block Library";
      this.subtitle.textContent = "No active file";
      this.subtitle.title = "";
      if (this.langBadge) this.langBadge.hidden = true;
    }
    this.#renderMode();
  }

  focusSearch() {
    if (this.mode !== "blocks") {
      this.mode = "blocks";
      this.#renderMode();
    }
    this.searchInput.focus();
    this.searchInput.select();
  }

  showMyBlocks() {
    this.mode = "blocks";
    this.category = "my-blocks";
    this.query = "";
    if (this.searchInput) this.searchInput.value = "";
    this.#syncClearButton();
    this.#renderMode();
  }

  markUsed(blockId) {
    if (!blockId) return;
    this.recent = [blockId, ...this.recent.filter((id) => id !== blockId)].slice(0, RECENT_LIMIT);
    writeArray(RECENT_KEY, this.recent);
    if (this.category === "recent" || this.category === "recommended") this.#renderContent({ preserveScroll: true });
  }

  saveReusable({ name, language, payload }) {
    const item = {
      id: `reusable-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(name || "Reusable flow").trim().slice(0, 80) || "Reusable flow",
      language,
      payload: structuredClone(payload),
      createdAt: new Date().toISOString()
    };
    this.reusable = [item, ...this.reusable].slice(0, 50);
    writeReusable(this.reusable);
    if (this.category === "my-blocks") this.#renderContent();
    return item;
  }

  toggleFavorite(blockId) {
    if (!blockId) return;
    // Patch the star in place instead of a full re-render so list scroll and
    // keyboard focus survive the toggle.
    const nowFav = !this.favorites.includes(blockId);
    this.favorites = nowFav
      ? [blockId, ...this.favorites]
      : this.favorites.filter((id) => id !== blockId);
    writeArray(FAVORITES_KEY, this.favorites);
    const star = this.element.querySelector(`[data-library-favorite="${CSS.escape(blockId)}"]`);
    if (star instanceof HTMLElement) {
      const definition = this.registry.getBlock(blockId);
      const label = nowFav ? "Remove from favorites" : "Add to favorites";
      star.classList.toggle("is-fav", nowFav);
      star.setAttribute("aria-pressed", nowFav ? "true" : "false");
      star.setAttribute("aria-label", label);
      star.title = label;
      star.innerHTML = icon(nowFav ? "star-fill" : "star");
      const card = star.closest("[data-library-block]");
      if (card instanceof HTMLElement && definition) {
        card.setAttribute("aria-label", `Add ${definition.accessibilityLabel}. Drag with the grip handle, or press Enter to add. ${nowFav ? "Favorited." : ""}`);
      }
    }
    if (this.category === "favorites") this.#renderContent({ preserveScroll: true });
    else this.#syncCounts();
    this.onNotify?.({
      kind: "info",
      title: nowFav ? "Added to Favorites" : "Removed from Favorites",
      message: this.registry.getBlock(blockId)?.displayName ?? blockId
    });
  }

  #setDropdown(open) {
    this.dropdownOpen = Boolean(open);
    this.dropdown.hidden = !this.dropdownOpen;
    this.dropdownWrap.classList.toggle("is-open", this.dropdownOpen);
    this.dropdownTrigger.setAttribute("aria-expanded", this.dropdownOpen ? "true" : "false");
  }

  #syncClearButton() {
    if (this.clearButton) this.clearButton.hidden = !this.searchInput?.value;
  }

  #renderMode(options = {}) {
    if (this.mode !== "blocks" && this.mode !== "outline") this.mode = "blocks";
    const blockMode = this.mode === "blocks";
    for (const button of this.element.querySelectorAll("[data-library-mode]")) {
      const active = button.dataset.libraryMode === this.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
      button.tabIndex = active ? 0 : -1;
    }
    const searchable = true;
    this.searchRow.hidden = !searchable;
    this.dropdownWrap.hidden = !blockMode;
    if (this.foot) this.foot.hidden = !blockMode;
    this.searchInput.placeholder = this.mode === "outline" ? "Find in program…  ( / )" : "Search blocks…  ( / )";
    this.content.id = blockMode ? "nx-library-panel-blocks" : "nx-library-panel-outline";
    this.content.setAttribute("aria-labelledby", blockMode ? "nx-library-tab-blocks" : "nx-library-tab-outline");
    // The title stays stable — switching to Outline is a view change, not a new panel.
    this.title.textContent = "Block Library";
    this.#renderContent(options);
  }

  #addBlock(definitionId) {
    if (!definitionId) return;
    hideBlockTooltipNow();
    this.onAddBlock?.(definitionId, { center: true });
    this.markUsed(definitionId);
    const definition = this.registry.getBlock(definitionId);
    this.onNotify?.({
      kind: "success",
      title: `Added ${definition?.displayName ?? "block"}`,
      message: "Placed at canvas center — drag it where you need it."
    });
  }

  #toggleSection(key) {
    if (this.collapsed.has(key)) this.collapsed.delete(key);
    else this.collapsed.add(key);
    writeCollapsed(this.collapsed);
    const section = this.content.querySelector(`[data-library-section="${CSS.escape(key)}"]`);
    if (section instanceof HTMLElement) {
      const nowCollapsed = this.collapsed.has(key);
      section.classList.toggle("is-collapsed", nowCollapsed);
      const toggle = section.querySelector("[data-library-section-toggle]");
      toggle?.setAttribute("aria-expanded", nowCollapsed ? "false" : "true");
    }
  }

  #syncCounts() {
    // Light refresh of header counts without rebuilding the list.
    this.#renderContent({ preserveScroll: true, countsOnly: false });
  }

  #renderContent({ preserveScroll = false, countsOnly = false } = {}) {
    if (!this.project) return;
    if (this.mode === "outline") {
      this.#renderOutline({ preserveScroll });
      return;
    }
    const file = this.project.files.find((candidate) => candidate.id === this.project.activeFileId);
    if (!file) return;

    const cats = this.registry.listCategories(file.language);
    // Render dropdown with ALL categories
    const allBlocks = this.registry.listBlocks({ language: file.language });
    const menuItems = [
      { id: "all", displayName: "All blocks", icon: "blocks", count: allBlocks.length },
      { id: "recommended", displayName: "Recommended", icon: "sparkles", count: this.#recommendedBlocks(file, allBlocks).length },
      { id: "my-blocks", displayName: "My Blocks", icon: "package", count: this.reusable.filter((item) => item.language === file.language).length },
      { id: "recent", displayName: "Recent", icon: "refresh", count: this.recent.filter((id) => this.registry.getBlock(id)?.language === file.language).length },
      { id: "favorites", displayName: "Favorites", icon: "star", count: this.favorites.filter((id) => this.registry.getBlock(id)?.language === file.language).length },
      ...cats.map((cat) => ({ ...cat, count: this.registry.listBlocks({ language: file.language, category: cat.id }).length }))
    ];
    const activeItem = menuItems.find((item) => item.id === this.category) ?? menuItems[0];
    if (this.dropdownLabel) {
      this.dropdownLabel.textContent = activeItem.displayName;
    }
    if (this.dropdownTrigger) {
      const filtered = this.category !== "all" || this.query.trim();
      this.dropdownTrigger.classList.toggle("is-filtered", Boolean(filtered));
      this.dropdownTrigger.setAttribute("aria-label", `Filter by category, current: ${activeItem.displayName}`);
    }
    this.dropdown.innerHTML = menuItems.map((item) => `
      <button class="nx-library-dropdown-item ${this.category === item.id ? "is-active" : ""} ${item.count === 0 ? "is-empty" : ""}" type="button" role="menuitemradio" aria-checked="${this.category === item.id ? "true" : "false"}" data-library-dropdown-item="${escapeHtml(item.id)}">
        ${icon(item.icon)} <span>${escapeHtml(item.displayName)}</span>
        <span class="nx-library-dropdown-item__count">${item.count}</span>
      </button>`).join("");
    this.dropdown.insertAdjacentHTML("beforeend", `
      <span class="nx-library-dropdown__sep" aria-hidden="true"></span>
      <button class="nx-library-dropdown-item nx-library-dropdown-item--clear" type="button" role="menuitem" data-library-dropdown-item="all">${icon("close")} <span>Clear filter</span></button>
      <p class="nx-library-dropdown__note">Showing ${escapeHtml(file.language.toUpperCase())} only</p>`);

    if (this.clearFilterButton) {
      this.clearFilterButton.hidden = !(this.category !== "all" || this.query.trim());
    }

    if (this.category === "my-blocks") {
      this.#renderReusable(file, { preserveScroll });
      return;
    }

    // Get filtered blocks
    let blocks = rankBlocks(this.registry.listBlocks({ language: file.language, query: this.query }), this.query);
    let basis = "";
    let basisDetail = "";
    if (this.category === "recommended") {
      const selectedIds = (this.project?.workspace?.selectedIds ?? []).filter((id) => file.blockState.nodes[id]);
      const selectedNames = selectedIds
        .map((id) => this.registry.getBlock(file.blockState.nodes[id]?.definitionId)?.displayName)
        .filter(Boolean)
        .slice(0, 2);
      basis = selectedIds.length
        ? `Recommended for ${selectedNames.length ? selectedNames.join(", ") : `${selectedIds.length} selected`}`
        : "Recently used";
      basisDetail = selectedIds.length
        ? "Matches open inputs on your selection"
        : "Nothing selected — showing your most-used blocks";
      blocks = rankBlocks(this.#recommendedBlocks(file, allBlocks).filter((item) => matchesQuery(item, this.query)), this.query);
    }
    else if (this.category === "recent") blocks = rankBlocks(this.recent.map((id) => this.registry.getBlock(id)).filter((item) => item?.language === file.language && matchesQuery(item, this.query)), this.query);
    else if (this.category === "favorites") blocks = rankBlocks(this.favorites.map((id) => this.registry.getBlock(id)).filter((item) => item?.language === file.language && matchesQuery(item, this.query)), this.query);
    else if (this.category !== "all") blocks = blocks.filter((block) => block.category === this.category);

    this.#updateCountLine({ file, total: allBlocks.length, shown: blocks.length });

    if (!blocks.length) {
      this.content.innerHTML = this.#emptyState();
      return;
    }

    const query = this.query;
    const card = (block) => renderBlockCard(block, { isFavorite: this.favorites.includes(block.id), highlight: query });
    const scrollTop = preserveScroll ? this.content.scrollTop : 0;
    const basisHtml = basis
      ? `<div class="nx-library-banner" role="note">${icon("sparkles")}<span><strong>${escapeHtml(basis)}</strong><small>${escapeHtml(basisDetail)}</small></span></div>`
      : "";

    // Always group blocks by category
    if (this.category === "all" && !this.query.trim()) {
      const grouped = {};
      const ungrouped = [];
      for (const block of blocks) {
        if (cats.some((c) => c.id === block.category)) {
          if (!grouped[block.category]) grouped[block.category] = [];
          grouped[block.category].push(block);
        } else {
          ungrouped.push(block);
        }
      }

      let html = "";
      for (const cat of cats) {
        const catBlocks = grouped[cat.id];
        if (!catBlocks?.length) continue;
        html += this.#sectionHtml({ key: `cat:${cat.id}`, title: cat.displayName, count: catBlocks.length, cards: catBlocks.map(card).join("") });
      }
      if (ungrouped.length) {
        html += this.#sectionHtml({ key: "cat:__more", title: "More blocks", count: ungrouped.length, cards: ungrouped.map(card).join("") });
      }
      this.content.innerHTML = basisHtml + html;
    } else {
      this.content.innerHTML = basisHtml + `<div class="nx-library-results">${blocks.map(card).join("")}</div>`;
    }
    if (preserveScroll) this.content.scrollTop = scrollTop;
  }

  #sectionHtml({ key, title, count, cards }) {
    const collapsed = this.collapsed.has(key);
    return `<section class="nx-library-section ${collapsed ? "is-collapsed" : ""}" data-library-section="${escapeHtml(key)}">
      <button class="nx-library-section-label" type="button" data-library-section-toggle="${escapeHtml(key)}" aria-expanded="${collapsed ? "false" : "true"}" title="${collapsed ? "Expand" : "Collapse"} ${escapeHtml(title)}">${icon("down")}<span>${escapeHtml(title)}</span><span class="nx-library-section-label__count">${count}</span></button>
      <div class="nx-library-section__cards">${cards}</div>
    </section>`;
  }

  #emptyState() {
    const query = this.query.trim();
    if (this.category === "favorites" && !query) {
      return `<div class="nx-library-empty">${icon("star")}<strong>No favorites yet</strong><p>Star blocks to pin them here for one-click access.</p><button class="nx-btn nx-btn--accent" type="button" data-library-browse-all>Browse all blocks</button></div>`;
    }
    if (this.category === "recent" && !query) {
      return `<div class="nx-library-empty">${icon("refresh")}<strong>No recent blocks</strong><p>Blocks you add will appear here.</p><button class="nx-btn" type="button" data-library-browse-all>Browse all blocks</button></div>`;
    }
    return `<div class="nx-library-empty">${icon("search")}<strong>No blocks found</strong><p>${query ? `Nothing matches &ldquo;${escapeHtml(query)}&rdquo;.` : "Nothing in this view."} Try another category or search term.</p><button class="nx-btn" type="button" data-library-browse-all>Browse all blocks</button></div>`;
  }

  #updateCountLine({ file, total, shown }) {
    if (!this.countLine) return;
    const query = this.query.trim();
    const scope = ` · ${file.language.toUpperCase()} only`;
    this.countLine.textContent = (query || this.category !== "all")
      ? `${shown} of ${total}${scope}`
      : `${total} blocks${scope}`;
  }

  #renderReusable(file, { preserveScroll = false } = {}) {
    const query = this.query.trim().toLowerCase();
    const mine = this.reusable.filter((item) => item.language === file.language);
    const items = mine.filter((item) => !query || fuzzyIncludes(`${item.name} ${Object.keys(item.payload?.nodes ?? {}).length} blocks`.toLowerCase(), query));
    this.#updateCountLine({ file, total: mine.length, shown: items.length });
    const scrollTop = preserveScroll ? this.content.scrollTop : 0;
    this.content.innerHTML = items.length ? `<div class="nx-reusable-list">${items.map((item) => {
      const nodeCount = Object.keys(item.payload?.nodes ?? {}).length;
      const created = formatDate(item.createdAt);
      return `
      <article class="nx-reusable-card">
        <span class="nx-reusable-card__icon">${icon("package")}</span>
        <span class="nx-reusable-card__body"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.language.toUpperCase())} · ${nodeCount} block${nodeCount === 1 ? "" : "s"}${created ? ` · ${escapeHtml(created)}` : ""}</small></span>
        <span class="nx-reusable-card__actions">
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-library-reusable-add="${escapeHtml(item.id)}" aria-label="Add ${escapeHtml(item.name)}" title="Add to canvas">${icon("plus")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-library-reusable-rename="${escapeHtml(item.id)}" aria-label="Rename ${escapeHtml(item.name)}" title="Rename">${icon("type")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-library-reusable-duplicate="${escapeHtml(item.id)}" aria-label="Duplicate ${escapeHtml(item.name)}" title="Duplicate">${icon("duplicate")}</button>
          <button class="nx-icon-btn nx-icon-btn--flat nx-icon-btn--sm" type="button" data-library-reusable-remove="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}" title="Delete">${icon("trash")}</button>
        </span>
      </article>`;
    }).join("")}</div>` : `<div class="nx-library-empty">${icon("package")}<strong>No reusable flows yet</strong><p>Select blocks on the canvas and choose &ldquo;Save to My Blocks&rdquo; in the Inspector.</p><button class="nx-btn" type="button" data-library-browse-all>Browse all blocks</button></div>`;
    if (preserveScroll) this.content.scrollTop = scrollTop;
  }

  #renameReusable(id) {
    const item = this.reusable.find((entry) => entry.id === id);
    if (!item) return;
    const next = globalThis.prompt?.("Rename reusable flow", item.name);
    if (next == null) return;
    const name = String(next).trim().slice(0, 80);
    if (!name || name === item.name) return;
    item.name = name;
    writeReusable(this.reusable);
    this.#renderContent({ preserveScroll: true });
  }

  #duplicateReusable(id) {
    const item = this.reusable.find((entry) => entry.id === id);
    if (!item) return;
    const copy = {
      ...structuredClone(item),
      id: `reusable-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: `${item.name} (copy)`.slice(0, 80),
      createdAt: new Date().toISOString()
    };
    this.reusable = [copy, ...this.reusable].slice(0, 50);
    writeReusable(this.reusable);
    this.#renderContent({ preserveScroll: true });
    this.onNotify?.({ kind: "success", title: "Duplicated flow", message: copy.name });
  }

  #recommendedBlocks(file, allBlocks) {
    const selected = (this.project?.workspace?.selectedIds ?? []).map((id) => file.blockState.nodes[id]).filter(Boolean);
    const acceptedTypes = [];
    let canAppendFlow = false;
    for (const node of selected) {
      const definition = this.registry.getBlock(node.definitionId);
      if (!definition) continue;
      for (const inputDef of definition.inputs ?? []) {
        if (!node.inputs?.[inputDef.key]?.blockId) acceptedTypes.push(...(inputDef.accepts ?? []));
      }
      if (definition.stackable) canAppendFlow = true;
    }
    let ranked = allBlocks.filter((definition) => {
      const output = producedType(definition);
      if (acceptedTypes.length && typeMatches(acceptedTypes, output)) return true;
      return canAppendFlow && definition.stackable;
    });
    if (!ranked.length) {
      const recentOrder = new Map(this.recent.map((id, index) => [id, index]));
      ranked = [...allBlocks].sort((a, b) => (recentOrder.get(a.id) ?? 999) - (recentOrder.get(b.id) ?? 999));
    }
    return ranked.slice(0, 12);
  }

  #renderOutline({ preserveScroll = false } = {}) {
    const file = this.project.files.find((candidate) => candidate.id === this.project.activeFileId);
    if (!file) {
      this.content.innerHTML = `<div class="nx-library-empty">${icon("file")}<strong>No active file</strong><p>Open a file to see its program outline.</p></div>`;
      return;
    }
    const selected = new Set(this.project.workspace?.selectedIds ?? []);
    const query = this.query.trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    const seen = new Set();
    const rows = [];
    let matchCount = 0;
    const visit = (blockId, depth = 0, relation = "root", trail = []) => {
      if (!blockId || seen.has(blockId)) return;
      const node = file.blockState.nodes[blockId];
      if (!node) return;
      seen.add(blockId);
      const definition = this.registry.getBlock(node.definitionId);
      const label = definition?.displayName ?? node.definitionId;
      const searchable = `${label} ${definition?.category ?? ""} ${node.definitionId} ${outlineRelationLabel(relation)}`.toLowerCase();
      const matches = !tokens.length || tokens.every((token) => fuzzyIncludes(searchable, token));
      const crumb = trail.length ? ` · in ${trail.slice(-2).join(" › ")}` : "";
      if (matches) {
        matchCount += 1;
        const isSelected = selected.has(blockId);
        rows.push(`<button class="nx-outline-row ${isSelected ? "is-active" : ""}" style="--outline-depth:${Math.min(depth, 8)}" type="button" data-library-outline-block="${escapeHtml(blockId)}" aria-current="${isSelected ? "true" : "false"}" title="${escapeHtml(label)}${escapeHtml(crumb)} — select and reveal on canvas"><span class="nx-outline-row__grip" aria-hidden="true">${icon("chevron")}</span><span class="nx-outline-row__relation">${escapeHtml(outlineRelationLabel(relation))}</span><span class="nx-outline-row__name">${escapeHtml(label)}</span><span class="nx-outline-row__type">${escapeHtml(definition?.category ?? "block")}</span></button>`);
      }
      const nextTrail = [...trail, label];
      for (const input of Object.values(node.inputs ?? {})) if (input?.blockId) visit(input.blockId, depth + 1, "value", nextTrail);
      for (const [slotKey, roots] of Object.entries(node.children ?? {})) for (const rootId of roots) visit(rootId, depth + 1, slotKey, nextTrail);
      if (node.nextId) visit(node.nextId, depth, "next", trail);
    };
    for (const rootId of file.blockState.roots) visit(rootId, 0, "root", []);
    for (const blockId of Object.keys(file.blockState.nodes)) if (!seen.has(blockId)) visit(blockId, 0, "root", []);
    this.#updateCountLine({ file, total: Object.keys(file.blockState.nodes).length, shown: matchCount });
    const scrollTop = preserveScroll ? this.content.scrollTop : 0;
    if (query) {
      this.content.innerHTML = rows.length
        ? `<div class="nx-library-banner" role="note">${icon("search")}<span><strong>${matchCount} match${matchCount === 1 ? "" : "es"}</strong><small>Parent context kept via tooltips</small></span></div><div class="nx-outline">${rows.join("")}</div>`
        : `<div class="nx-library-empty">${icon("search")}<strong>No matches</strong><p>Nothing in this program matches &ldquo;${escapeHtml(this.query.trim())}&rdquo;.</p></div>`;
    } else {
      this.content.innerHTML = rows.length
        ? `<div class="nx-library-banner" role="note">${icon("list")}<span><strong>${matchCount} block${matchCount === 1 ? "" : "s"}</strong><small>Select to reveal on the canvas</small></span></div><div class="nx-outline">${rows.join("")}</div>`
        : `<div class="nx-library-empty">${icon("blocks")}<strong>No blocks yet</strong><p>Add blocks from the Blocks view to build your program.</p><button class="nx-btn" type="button" data-library-browse-all>Browse all blocks</button></div>`;
    }
    if (preserveScroll) this.content.scrollTop = scrollTop;
  }
}

function matchesQuery(block, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return needle.split(/\s+/).filter(Boolean).every((token) => fuzzyIncludes([block.id, block.displayName, block.description, block.category, ...block.searchTerms].join(" ").toLowerCase(), token));
}

/** Exact-name hits first, then prefix, then everything else. */
function rankBlocks(blocks, query) {
  const tokens = String(query ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return blocks;
  const first = tokens[0];
  const scored = blocks.map((block, index) => {
    const name = String(block.displayName ?? "").toLowerCase();
    const id = String(block.id ?? "").toLowerCase();
    let score = 3;
    if (name === first || id === first) score = 0;
    else if (name.startsWith(first) || id.startsWith(first)) score = 1;
    else if (name.includes(first) || id.includes(first)) score = 2;
    return { block, score, index };
  });
  scored.sort((a, b) => a.score - b.score || a.index - b.index);
  return scored.map((entry) => entry.block);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const OUTLINE_RELATION_LABELS = Object.freeze({
  root: "root",
  next: "then",
  value: "value",
  orphan: "loose",
  body: "body",
  children: "child",
  head: "head",
  items: "item",
  declarations: "style",
  rules: "rule",
  then: "then",
  else: "otherwise",
  success: "on success",
  failure: "on error",
  catch: "on error",
  except: "on error"
});

function outlineRelationLabel(relation) {
  const key = String(relation ?? "");
  return OUTLINE_RELATION_LABELS[key] ?? key.replace(/[-_]+/g, " ").trim() ?? key;
}

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeArray(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable in private or embedded contexts.
  }
}

function readReusable() {
  try {
    const value = JSON.parse(localStorage.getItem(REUSABLE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((item) => item && item.id && item.payload) : [];
  } catch { return []; }
}

function writeReusable(value) {
  try { localStorage.setItem(REUSABLE_KEY, JSON.stringify(value)); } catch { /* optional storage */ }
}

function readCollapsed() {
  try {
    const value = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "[]");
    return new Set(Array.isArray(value) ? value.filter((key) => typeof key === "string") : []);
  } catch { return new Set(); }
}

function writeCollapsed(collapsed) {
  try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed].slice(0, 100))); } catch { /* optional */ }
}
