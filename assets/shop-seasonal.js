
/* ONYX Seasonal Shop Dropdown
 * Load AFTER assets/shop.js.
 */
(() => {
  "use strict";

  let seasonalSections = [];
  let dropdown = null;
  let seasonalButton = null;

  function sectionIdFor(item) {
    return item?.metadata && typeof item.metadata === "object"
      ? String(item.metadata.seasonal_section || "")
      : "";
  }

  // Render shop items using the selected category or collection.
  function renderSeasonalShop() {
    const grid = document.getElementById("shop-grid");
    const count = document.getElementById("owned-count");

    if (!grid || !Array.isArray(catalog)) return;

    const owned = catalog.filter(item => item.owned);

    if (count) {
      count.textContent = owned.length;
    }

    const filtered = catalog.filter(item => {
      if (currentFilter === "all") return true;

      if (currentFilter === "owned") {
        return item.owned;
      }

      if (currentFilter === "event") {
        return item.category === "event" && !sectionIdFor(item);
      }

      if (String(currentFilter).startsWith("seasonal:")) {
        const selectedId = String(currentFilter).slice(9);

        return (
          item.category === "event" &&
          sectionIdFor(item) === selectedId
        );
      }

      return (item.section || item.category) === currentFilter;
    });

    grid.replaceChildren();

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty";

      if (currentFilter === "owned") {
        empty.textContent =
          "You haven't collected any shop items yet.";
      } else {
        empty.textContent =
          "No items are currently available in this collection.";
      }

      grid.append(empty);
    } else {
      filtered.forEach(item => {
        grid.append(createItemCard(item));
      });
    }

    if (typeof updateFilterButtons === "function") {
      updateFilterButtons();
    }

    updateDropdownSelection();
  }

  // Keep the selected collection highlighted.
  function updateDropdownSelection() {
    if (!dropdown) return;

    dropdown.querySelectorAll("button[data-filter]").forEach(button => {
      const active = button.dataset.filter === currentFilter;

      button.classList.toggle("active", active);

      button.style.background = active
        ? "var(--teal)"
        : "#101f22";

      button.style.color = active
        ? "#031011"
        : "#e8f0f0";
    });

    if (seasonalButton) {
      seasonalButton.classList.toggle(
        "active",
        currentFilter === "event"
      );
    }
  }

  // Close the dropdown.
  function closeDropdown() {
    if (!dropdown || !seasonalButton) return;

    dropdown.hidden = true;
    dropdown.style.display = "none";

    seasonalButton.setAttribute(
      "aria-expanded",
      "false"
    );
  }

  // Open or close the dropdown.
  function toggleDropdown() {
    if (!dropdown || !seasonalButton) return;

    const opening = dropdown.hidden;

    dropdown.hidden = !opening;
    dropdown.style.display = opening ? "flex" : "none";

    seasonalButton.setAttribute(
      "aria-expanded",
      String(opening)
    );
  }

  // Build the dropdown underneath the Seasonal button.
  function buildDropdown() {
    const filters = document.getElementById("filters");

    seasonalButton = filters?.querySelector(
      'button[data-filter="event"]'
    );

    if (!filters || !seasonalButton) return;

    if (dropdown && dropdown.isConnected) return;

    const wrapper = document.createElement("div");

    wrapper.id = "seasonal-filter-wrapper";

    wrapper.style.cssText = [
      "position:relative",
      "display:inline-flex",
      "align-items:center"
    ].join(";");

    seasonalButton.parentNode.insertBefore(
      wrapper,
      seasonalButton
    );

    wrapper.append(seasonalButton);

    seasonalButton.setAttribute("aria-haspopup", "true");
    seasonalButton.setAttribute("aria-expanded", "false");
    seasonalButton.setAttribute(
      "aria-controls",
      "seasonal-dropdown"
    );

    dropdown = document.createElement("div");

    dropdown.id = "seasonal-dropdown";
    dropdown.hidden = true;

    dropdown.style.cssText = [
      "position:absolute",
      "z-index:100",
      "top:calc(100% + 8px)",
      "left:0",
      "min-width:180px",
      "max-height:280px",
      "overflow-y:auto",
      "padding:7px",
      "background:#0b1518",
      "border:1px solid #36565a",
      "border-radius:5px",
      "box-shadow:0 12px 30px rgba(0,0,0,.4)",
      "display:none",
      "flex-direction:column",
      "gap:5px"
    ].join(";");

    wrapper.append(dropdown);

    // Seasonal button opens the general Seasonal collection
    // and toggles the collection dropdown.
    seasonalButton.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopImmediatePropagation();

        currentFilter = "event";

        renderSeasonalShop();
        toggleDropdown();
      },
      true
    );

    // Close when clicking outside the dropdown.
    document.addEventListener("click", event => {
      if (!wrapper.contains(event.target)) {
        closeDropdown();
      }
    });

    // Close when Escape is pressed.
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeDropdown();
      }
    });
  }

  // Create a menu button for every active seasonal section.
  function renderSeasonalButtons() {
    buildDropdown();

    if (!dropdown) return;

    dropdown.replaceChildren();

    seasonalSections.forEach(section => {
      const button = document.createElement("button");

      button.type = "button";
      button.dataset.filter =
        "seasonal:" + section.section_id;

      button.textContent = section.name;

      button.style.cssText = [
        "width:100%",
        "text-align:left",
        "padding:10px 12px",
        "border:1px solid #36565a",
        "border-radius:3px",
        "background:#101f22",
        "color:#e8f0f0",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");

      button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        renderSeasonalShop();
        closeDropdown();
      });

      dropdown.append(button);
    });

    if (!seasonalSections.length) {
      const empty = document.createElement("div");

      empty.textContent = "No collections available";

      empty.style.cssText =
        "padding:10px;color:#9aaeb0;font-size:12px";

      dropdown.append(empty);
    }

    updateDropdownSelection();
  }

  // Retrieve active sections from the backend.
  async function loadSeasonalSections() {
    const data = await api("/api/shop");

    seasonalSections = Array.isArray(data.seasonal_sections)
      ? data.seasonal_sections
      : [];

    renderSeasonalButtons();
  }

  // Initialize the seasonal shop integration.
  function start() {
    // Save the original shop refresh function before replacing it.
    const originalRefreshShop = refreshShop;

    // Replace the shop renderer with the seasonal-aware renderer.
    renderShop = renderSeasonalShop;
    window.renderShop = renderSeasonalShop;

    // Wrap the original refresh function.
    // Never call this wrapper from itself.
    const wrappedRefreshShop = async function(...args) {
      const result = await originalRefreshShop.apply(this, args);

      try {
        await loadSeasonalSections();
      } catch (error) {
        console.warn(
          "ONYX seasonal sections unavailable:",
          error
        );
      }

      renderSeasonalShop();

      return result;
    };

    refreshShop = wrappedRefreshShop;
    window.refreshShop = wrappedRefreshShop;

    buildDropdown();

    loadSeasonalSections().catch(error => {
      console.warn(
        "ONYX seasonal sections unavailable:",
        error
      );
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      {once: true}
    );
  } else {
    start();
  }
})();
