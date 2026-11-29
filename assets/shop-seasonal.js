/* ONYX Seasonal Shop Section Filters
 * Load AFTER assets/shop.js on shop/index.html.
 * Keeps the existing category, purchase, and inventory logic intact.
 */
(() => {
  "use strict";

  let seasonalSections = [];

  function sectionIdFor(item) {
    return item?.metadata && typeof item.metadata === "object"
      ? String(item.metadata.seasonal_section || "")
      : "";
  }

  function renderSeasonalButtons() {
    const filters = document.getElementById("filters");
    if (!filters) return;

    filters.querySelectorAll("[data-seasonal-generated='true']").forEach(el => el.remove());

    const seasonalButton = filters.querySelector('button[data-filter="event"]');
    if (!seasonalButton) return;

    seasonalSections.forEach(section => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.filter = "seasonal:" + section.section_id;
      button.dataset.seasonalGenerated = "true";
      button.textContent = section.name;
      seasonalButton.insertAdjacentElement("afterend", button);
    });

    if (typeof updateFilterButtons === "function") updateFilterButtons();
  }

  function renderSeasonalShop() {
    const grid = document.getElementById("shop-grid");
    const count = document.getElementById("owned-count");
    if (!grid || !Array.isArray(catalog)) return;

    const owned = catalog.filter(item => item.owned);
    if (count) count.textContent = owned.length;

    const filtered = catalog.filter(item => {
      if (currentFilter === "all") return true;
      if (currentFilter === "owned") return item.owned;

      if (currentFilter === "event") {
        return item.category === "event" && !sectionIdFor(item);
      }

      if (String(currentFilter).startsWith("seasonal:")) {
        const selectedId = String(currentFilter).slice("seasonal:".length);
        return item.category === "event" && sectionIdFor(item) === selectedId;
      }

      const section = item.section || item.category;
      return section === currentFilter;
    });

    grid.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      if (currentFilter === "owned") {
        empty.textContent = "You haven't collected any shop items yet.";
      } else if (currentFilter === "event" || String(currentFilter).startsWith("seasonal:")) {
        empty.textContent = "No items are currently available in this seasonal collection.";
      } else {
        empty.textContent = "No items in this category yet.";
      }
      grid.append(empty);
    } else {
      filtered.forEach(item => grid.append(createItemCard(item)));
    }

    if (typeof updateFilterButtons === "function") updateFilterButtons();
  }

  async function loadSeasonalSections() {
    const data = await api("/api/shop");
    seasonalSections = Array.isArray(data.seasonal_sections)
      ? data.seasonal_sections
      : [];
    renderSeasonalButtons();
  }

  function start() {
    if (typeof window.renderShop === "function") {
      window.renderShop = renderSeasonalShop;
    }

    if (typeof window.refreshShop === "function") {
      const originalRefresh = window.refreshShop;
      window.refreshShop = async function(...args) {
        const result = await originalRefresh.apply(this, args);
        try {
          await loadSeasonalSections();
        } catch (error) {
          console.warn("ONYX seasonal section list could not be loaded:", error);
        }
        renderSeasonalShop();
        return result;
      };
    }

    // The original shop.js filter listener calls renderShop; replace the
    // global function binding as well as window property for classic scripts.
    try { renderShop = renderSeasonalShop; } catch (_) {}
    try {
      const original = refreshShop;
      refreshShop = async function(...args) {
        const result = await original.apply(this, args);
        try { await loadSeasonalSections(); } catch (error) {
          console.warn("ONYX seasonal sections unavailable:", error);
        }
        renderSeasonalShop();
        return result;
      };
    } catch (_) {}

    loadSeasonalSections().catch(error => {
      console.warn("ONYX seasonal sections unavailable:", error);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {once: true});
  } else {
    start();
  }
})();
