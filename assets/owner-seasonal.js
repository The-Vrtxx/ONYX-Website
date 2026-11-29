
/* ONYX Seasonal Section Manager
 * Load AFTER assets/owner.js on owner/index.html.
 */
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);

  let sections = [];
  let editorConnected = false;
  let saveHookConnected = false;

  async function request(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: {
        "Accept": "application/json",
        ...(options.body ? {"Content-Type": "application/json"} : {})
      },
      body: options.body
    });

    let data = {};

    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(
        data.error || "Seasonal section request failed."
      );
    }

    return data;
  }

  function message(text, error = false) {
    const el = $("seasonal-section-message");
    if (!el) return;

    el.textContent = text || "";
    el.className = error ? "message error" : "message";
  }

  function slugify(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
  }

  // Populate the asset assignment dropdown.
  function refreshAssignmentOptions(selected = "") {
    const select = $("asset-seasonal-section");
    if (!select) return;

    select.replaceChildren();

    const general = document.createElement("option");
    general.value = "";
    general.textContent =
      "Unassigned — show in general Seasonal";

    select.append(general);

    sections.forEach(section => {
      const option = document.createElement("option");

      option.value = section.section_id;

      option.textContent =
        section.name +
        (section.is_active ? "" : " (hidden)");

      select.append(option);
    });

    select.value = selected || "";
  }

  function readCurrentAssignment() {
    try {
      const metadata = JSON.parse(
        $("asset-metadata")?.value || "{}"
      );

      if (
        !metadata ||
        typeof metadata !== "object" ||
        Array.isArray(metadata)
      ) {
        return "";
      }

      return String(metadata.seasonal_section || "");
    } catch (_) {
      return "";
    }
  }

  // Place the Seasonal selector directly beneath Category.
  function ensureAssignmentField() {
    const metadata = $("asset-metadata");
    const category = $("asset-category");

    if (!metadata || !category) return;

    let label = $("asset-seasonal-section-wrap");
    let select = $("asset-seasonal-section");

    if (!label || !select) {
      label = document.createElement("label");
      label.className = "wide";
      label.id = "asset-seasonal-section-wrap";
      label.textContent = "Seasonal section";

      select = document.createElement("select");
      select.id = "asset-seasonal-section";
      select.style.width = "100%";

      label.append(select);
    }

    // Always position the selector immediately after Category.
    const categoryLabel = category.closest("label");

    if (categoryLabel && categoryLabel.parentElement) {
      categoryLabel.insertAdjacentElement(
        "afterend",
        label
      );
    }

    function updateVisibility() {
      const isEvent = category.value === "event";

      label.hidden = !isEvent;

      if (!isEvent) {
        select.value = "";
      }
    }

    // Prevent duplicate category listeners.
    if (!category.dataset.seasonalListener) {
      category.addEventListener(
        "change",
        updateVisibility
      );

      category.dataset.seasonalListener = "true";
    }

    updateVisibility();

    refreshAssignmentOptions(readCurrentAssignment());
  }

  // Display the section manager.
  function renderSections() {
    const list = $("seasonal-section-list");
    if (!list) return;

    list.replaceChildren();

    if (!sections.length) {
      const empty = document.createElement("p");

      empty.className = "muted";
      empty.textContent =
        "No seasonal sections yet. Create one above.";

      list.append(empty);

      refreshAssignmentOptions();
      return;
    }

    sections.forEach(section => {
      const row = document.createElement("div");

      row.style.cssText = [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:12px",
        "flex-wrap:wrap",
        "padding:12px",
        "border:1px solid var(--line)",
        "border-radius:8px"
      ].join(";");

      const info = document.createElement("div");

      const title = document.createElement("strong");
      title.textContent = section.name;

      const meta = document.createElement("div");
      meta.className = "muted";
      meta.style.fontSize = "12px";

      meta.textContent =
        section.section_id +
        " · " +
        (section.is_active
          ? "Visible in shop"
          : "Hidden");

      info.append(title, meta);

      const actions = document.createElement("div");

      actions.style.cssText =
        "display:flex;gap:6px;flex-wrap:wrap";

      // Rename section.
      const rename = document.createElement("button");

      rename.type = "button";
      rename.className = "secondary-button";
      rename.textContent = "Rename";

      rename.addEventListener("click", async () => {
        const value = window.prompt(
          "New section name:",
          section.name
        );

        if (value === null) return;

        if (!value.trim()) {
          message(
            "Section name cannot be empty.",
            true
          );
          return;
        }

        try {
          await request(
            "/api/owner/seasonal-sections/" +
              encodeURIComponent(section.section_id),
            {
              method: "PATCH",
              body: JSON.stringify({
                name: value.trim()
              })
            }
          );

          await loadSections();
          message("Section renamed.");
        } catch (error) {
          message(error.message, true);
        }
      });

      // Change section order.
      const order = document.createElement("button");

      order.type = "button";
      order.className = "secondary-button";
      order.textContent = "Set order";

      order.addEventListener("click", async () => {
        const value = window.prompt(
          "Sort order (lower numbers appear first):",
          String(section.sort_order)
        );

        if (value === null) return;

        if (!/^-?\d+$/.test(value.trim())) {
          message(
            "Sort order must be a whole number.",
            true
          );
          return;
        }

        try {
          await request(
            "/api/owner/seasonal-sections/" +
              encodeURIComponent(section.section_id),
            {
              method: "PATCH",
              body: JSON.stringify({
                sort_order: Number(value)
              })
            }
          );

          await loadSections();
          message("Section order updated.");
        } catch (error) {
          message(error.message, true);
        }
      });

      // Hide or reactivate section.
      const visibility = document.createElement("button");

      visibility.type = "button";
      visibility.className = "button";

      visibility.textContent = section.is_active
        ? "Hide section"
        : "Show section";

      visibility.addEventListener("click", async () => {
        try {
          await request(
            "/api/owner/seasonal-sections/" +
              encodeURIComponent(section.section_id),
            {
              method: "PATCH",
              body: JSON.stringify({
                is_active: !section.is_active
              })
            }
          );

          await loadSections();

          message(
            section.is_active
              ? "Section hidden. Its assets are preserved."
              : "Section is visible again."
          );
        } catch (error) {
          message(error.message, true);
        }
      });

      actions.append(rename, order, visibility);
      row.append(info, actions);
      list.append(row);
    });

    refreshAssignmentOptions(readCurrentAssignment());
  }

  async function loadSections() {
    const data = await request(
      "/api/owner/seasonal-sections"
    );

    sections = Array.isArray(data.sections)
      ? data.sections
      : [];

    renderSections();
  }

  // Create the Seasonal section manager.
  function addManagerUI() {
    const panel = $("asset-library-panel");
    const toolbar = panel?.querySelector(".asset-toolbar");

    if (!panel || !toolbar) return false;

    if ($("seasonal-section-manager")) return true;

    const manager = document.createElement("section");

    manager.className = "panel";
    manager.id = "seasonal-section-manager";

    manager.style.cssText = [
      "display:block",
      "width:100%",
      "box-sizing:border-box",
      "margin:18px 0",
      "padding:18px",
      "border:1px solid var(--line)"
    ].join(";");

    manager.innerHTML = `
      <div class="eyebrow">
        OWNER ONLY · SEASONAL SHOP
      </div>

      <h3 style="margin:6px 0">
        Seasonal sections
      </h3>

      <p class="muted">
        Create named collections, assign Event assets to them,
        and hide a collection when its season ends.
        Hiding never deletes assets or ownership.
      </p>

      <form
        id="seasonal-section-form"
        style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"
      >
        <input
          id="seasonal-section-name"
          maxlength="60"
          placeholder="Section name (e.g. Christmas)"
          required
          style="flex:1;min-width:180px"
        >

        <input
          id="seasonal-section-id"
          maxlength="48"
          pattern="[a-z0-9_-]+"
          placeholder="section-id (e.g. christmas)"
          required
          style="flex:1;min-width:180px"
        >

        <button class="button primary" type="submit">
          Create section
        </button>
      </form>

      <div
        class="message"
        id="seasonal-section-message"
        role="status"
      ></div>

      <div
        id="seasonal-section-list"
        style="display:grid;gap:8px"
      ></div>
    `;

    toolbar.insertAdjacentElement(
      "afterend",
      manager
    );

    const name = $("seasonal-section-name");
    const id = $("seasonal-section-id");

    name.addEventListener("input", () => {
      if (!id.dataset.edited) {
        id.value = slugify(name.value);
      }
    });

    id.addEventListener("input", () => {
      id.dataset.edited = "true";
    });

    $("seasonal-section-form").addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        const sectionName = name.value.trim();
        const sectionId = slugify(id.value);

        if (!sectionName || !sectionId) {
          message(
            "Enter a valid section name and ID.",
            true
          );
          return;
        }

        try {
          await request(
            "/api/owner/seasonal-sections",
            {
              method: "POST",
              body: JSON.stringify({
                section_id: sectionId,
                name: sectionName
              })
            }
          );

          name.value = "";
          id.value = "";

          delete id.dataset.edited;

          await loadSections();

          message("Seasonal section created.");
        } catch (error) {
          message(error.message, true);
        }
      }
    );

    return true;
  }

  // Connect the assignment selector to the asset editor.
  function connectAssetEditor() {
    ensureAssignmentField();

    if (
      !editorConnected &&
      typeof window.openAssetEditor === "function"
    ) {
      const original = window.openAssetEditor;

      window.openAssetEditor = function(asset) {
        const result = original.apply(this, arguments);

        ensureAssignmentField();

        refreshAssignmentOptions(
          asset?.metadata?.seasonal_section || ""
        );

        const wrap = $("asset-seasonal-section-wrap");

        if (wrap) {
          wrap.hidden =
            $("asset-category").value !== "event";
        }

        return result;
      };

      editorConnected = true;
    }

    if (
      typeof window.resetAssetForm === "function" &&
      !window.resetAssetForm.seasonalWrapped
    ) {
      const originalReset = window.resetAssetForm;

      function wrappedReset(...args) {
        const result = originalReset.apply(this, args);

        ensureAssignmentField();
        refreshAssignmentOptions("");

        const wrap = $("asset-seasonal-section-wrap");

        if (wrap) {
          wrap.hidden =
            $("asset-category").value !== "event";
        }

        return result;
      }

      wrappedReset.seasonalWrapped = true;
      window.resetAssetForm = wrappedReset;
    }

    // Save the selected section into asset metadata.
    const form = $("asset-form");

    if (form && !saveHookConnected) {
      form.addEventListener(
        "submit",
        () => {
          const metadataField = $("asset-metadata");
          const category = $("asset-category");

          const selected =
            $("asset-seasonal-section")?.value || "";

          if (!metadataField || !category) return;

          try {
            const metadata = JSON.parse(
              metadataField.value || "{}"
            );

            if (
              !metadata ||
              typeof metadata !== "object" ||
              Array.isArray(metadata)
            ) {
              return;
            }

            if (
              category.value === "event" &&
              selected
            ) {
              metadata.seasonal_section = selected;
            } else {
              delete metadata.seasonal_section;
            }

            metadataField.value = JSON.stringify(
              metadata,
              null,
              2
            );
          } catch (_) {}
        },
        true
      );

      saveHookConnected = true;
    }
  }

  let initializationStarted = false;

  function initialize() {
    if (initializationStarted) return;

    const panel = $("asset-library-panel");

    if (!panel) return;

    const toolbar = panel.querySelector(".asset-toolbar");

    if (!toolbar) return;

    initializationStarted = true;

    addManagerUI();
    ensureAssignmentField();
    connectAssetEditor();

    loadSections().catch(error => {
      message(error.message, true);
    });
  }

  function start() {
    initialize();

    // Retry if dashboard content loads later.
    const observer = new MutationObserver(() => {
      if (!initializationStarted) {
        initialize();
      } else {
        connectAssetEditor();
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    // Reconnect editor hooks after dashboard initialization.
    let attempts = 0;

    const reconnect = window.setInterval(() => {
      connectAssetEditor();
      attempts++;

      if (saveHookConnected && editorConnected) {
        window.clearInterval(reconnect);
      }

      if (attempts >= 30) {
        window.clearInterval(reconnect);
      }
    }, 500);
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
