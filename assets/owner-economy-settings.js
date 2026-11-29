
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);
  let savedSettings = null;

  const ACTIVITIES = [
    {
      id: "daily",
      name: "Daily Reward",
      description: "Daily ONYX Credits claim.",
      fields: [
        ["reward", "Reward amount", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "weekly",
      name: "Weekly Reward",
      description: "Weekly ONYX Credits claim.",
      fields: [
        ["reward", "Reward amount", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "work",
      name: "Work",
      description: "Earn Credits by working.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "beg",
      name: "Beg",
      description: "Try your luck asking for Credits.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"],
        ["success_chance", "Success chance", "Percent"]
      ]
    },
    {
      id: "fish",
      name: "Fishing",
      description: "Catch fish and earn Credits.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "hunt",
      name: "Hunting",
      description: "Hunt for a Credits reward.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "search",
      name: "Searching",
      description: "Search for hidden Credits.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"]
      ]
    },
    {
      id: "crime",
      name: "Crime",
      description: "Risk a fine for a larger reward.",
      fields: [
        ["minimum", "Minimum reward", "Credits"],
        ["maximum", "Maximum reward", "Credits"],
        ["cooldown", "Cooldown", "Seconds"],
        ["success_chance", "Success chance", "Percent"],
        ["fine_minimum", "Minimum fine", "Credits"],
        ["fine_maximum", "Maximum fine", "Credits"]
      ]
    }
  ];

  async function api(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? {
          "Content-Type": "application/json"
        } : {})
      },
      body: options.body
    });

    let data = {};

    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(
        data.error || `Request failed (${response.status}).`
      );
    }

    return data;
  }

  function addStyles() {
    if ($("owner-economy-settings-styles")) return;

    const style = document.createElement("style");
    style.id = "owner-economy-settings-styles";

    style.textContent = `
      .earning-control {
        margin-top:22px;
        padding:20px;
        border:1px solid var(--line);
        background:#091316;
      }

      .earning-control h3 {
        margin:0 0 7px;
      }

      .earning-control p {
        color:var(--muted);
        font-size:13px;
        line-height:1.6;
      }

      .earning-global {
        display:flex;
        justify-content:space-between;
        align-items:center;
        flex-wrap:wrap;
        gap:15px;
        padding:18px;
        margin-top:18px;
        border:1px solid var(--line);
        background:#071012;
      }

      .earning-global strong {
        display:block;
        font-size:17px;
      }

      .earning-global small {
        display:block;
        margin-top:5px;
        color:var(--muted);
      }

      .earning-switch {
        width:20px;
        height:20px;
        accent-color:var(--teal);
        cursor:pointer;
      }

      .earning-grid {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:12px;
        margin-top:16px;
      }

      .earning-card {
        min-width:0;
        padding:17px;
        border:1px solid var(--line);
        background:#071012;
      }

      .earning-card-heading {
        display:flex;
        justify-content:space-between;
        align-items:flex-start;
        gap:12px;
      }

      .earning-card-heading h4 {
        margin:0;
        font-size:16px;
      }

      .earning-card-heading p {
        margin:5px 0 0;
        font-size:12px;
      }

      .earning-fields {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:11px;
        margin-top:17px;
      }

      .earning-field {
        display:grid;
        gap:6px;
        min-width:0;
        color:var(--muted);
        font-size:11px;
      }

      .earning-field input {
        width:100%;
        min-width:0;
        box-sizing:border-box;
        padding:11px;
        border:1px solid var(--line);
        background:#050b0e;
        color:#fff;
        font:inherit;
        font-size:14px;
      }

      .earning-field small {
        opacity:.7;
      }

      .earning-disabled {
        opacity:.55;
      }

      .earning-actions {
        display:flex;
        align-items:center;
        flex-wrap:wrap;
        gap:10px;
        margin-top:18px;
      }

      .earning-actions button {
        cursor:pointer;
      }

      .earning-message {
        margin-top:13px;
        min-height:18px;
        color:var(--muted);
        font-size:13px;
      }

      .earning-message.error {
        color:#ff9999;
      }

      .earning-message.success {
        color:#72dfb0;
      }

      .earning-updated {
        margin-top:8px;
        color:var(--muted);
        font-size:11px;
      }

      @media(max-width:650px) {
        .earning-grid,
        .earning-fields {
          grid-template-columns:1fr;
        }

        .earning-control {
          padding:15px;
        }
      }
    `;

    document.head.append(style);
  }

  function createPanel() {
    if ($("owner-earning-controls")) return;

    const arcadePanel = document.querySelector(
      '[data-dashboard-panel="arcade"]'
    );

    if (!arcadePanel) {
      console.error(
        "ONYX Economy Settings: Economy & Arcade panel not found."
      );
      return;
    }

    // Find the actual content container inside the Arcade dashboard.
    const contentPanel = arcadePanel.querySelector(":scope > .panel");

    if (!contentPanel) {
      console.error(
        "ONYX Economy Settings: Arcade content panel not found."
      );
      return;
    }

    const section = document.createElement("section");
    section.className = "earning-control";
    section.id = "owner-earning-controls";

    section.innerHTML = `
      <div>
        <div class="eyebrow">OWNER ONLY · CREDIT REWARDS</div>
        <h3>Earning & Reward Controls</h3>
        <p>
          Configure the global ONYX economy and the rewards available
          through Discord commands. Changes are saved to the ONYX database.
        </p>
      </div>

      <div class="earning-global">
        <div>
          <strong>Global ONYX Economy</strong>
          <small>
            Disabling this prevents economy commands and reward claims
            from operating.
          </small>
        </div>
        <input
          class="earning-switch"
          id="earning-global-enabled"
          type="checkbox"
          aria-label="Enable global ONYX economy"
        >
      </div>

      <div class="earning-grid" id="earning-activity-grid"></div>

      <div class="earning-actions">
        <button class="button" id="earning-reload" type="button">
          Reload Settings
        </button>
        <button class="button primary" id="earning-save" type="button">
          Save Earning Settings
        </button>
      </div>

      <div class="earning-message" id="earning-message" role="status"></div>
      <div class="earning-updated" id="earning-updated"></div>
    `;

    // Insert above the original Arcade Global Controls section.
    const firstSection = contentPanel.querySelector(".arcade-section");

    if (firstSection) {
      contentPanel.insertBefore(section, firstSection);
    } else {
      contentPanel.append(section);
    }

    const grid = $("earning-activity-grid");

    ACTIVITIES.forEach(activity => {
      const card = document.createElement("div");
      card.className = "earning-card";
      card.id = `earning-card-${activity.id}`;

      const fields = activity.fields.map(([key, label, unit]) => `
        <label class="earning-field">
          ${label}
          <input
            type="number"
            min="0"
            max="${key === "cooldown" ? "2592000" : "2000000000"}"
            step="1"
            id="earning-${activity.id}-${key}"
            data-activity="${activity.id}"
            data-field="${key}"
          >
          <small>${unit}</small>
        </label>
      `).join("");

      card.innerHTML = `
        <div class="earning-card-heading">
          <div>
            <h4>${activity.name}</h4>
            <p>${activity.description}</p>
          </div>
          <label aria-label="Enable ${activity.name}">
            <input
              class="earning-switch"
              type="checkbox"
              id="earning-${activity.id}-enabled"
              data-activity-toggle="${activity.id}"
            >
          </label>
        </div>
        <div class="earning-fields">${fields}</div>
      `;

      grid.append(card);
    });

    $("earning-save").addEventListener("click", saveSettings);
    $("earning-reload").addEventListener("click", loadSettings);

    $("earning-global-enabled").addEventListener(
      "change",
      updateDisabledStates
    );

    ACTIVITIES.forEach(activity => {
      $(`earning-${activity.id}-enabled`).addEventListener(
        "change",
        updateDisabledStates
      );
    });
  }

  function setMessage(message, type = "") {
    const el = $("earning-message");
    if (!el) return;

    el.textContent = message;
    el.className = `earning-message ${type}`;
  }

  function renderSettings(settings) {
    savedSettings = settings;

    $("earning-global-enabled").checked = Boolean(settings.enabled);

    ACTIVITIES.forEach(activity => {
      const config = settings.activities[activity.id];

      $(`earning-${activity.id}-enabled`).checked =
        Boolean(config.enabled);

      activity.fields.forEach(([key]) => {
        const input = $(`earning-${activity.id}-${key}`);
        input.value = config[key];
      });
    });

    updateDisabledStates();

    $("earning-updated").textContent =
      "Settings loaded from the ONYX database.";
  }

  function updateDisabledStates() {
    const globalEnabled = $("earning-global-enabled").checked;

    ACTIVITIES.forEach(activity => {
      const enabled =
        globalEnabled &&
        $(`earning-${activity.id}-enabled`).checked;

      const card = $(`earning-card-${activity.id}`);

      card.classList.toggle("earning-disabled", !enabled);

      activity.fields.forEach(([key]) => {
        $(`earning-${activity.id}-${key}`).disabled = !enabled;
      });
    });
  }

  function readSettings() {
    if (!savedSettings) {
      throw new Error("Load the current settings first.");
    }

    const settings = {
      enabled: $("earning-global-enabled").checked,
      activities: {}
    };

    ACTIVITIES.forEach(activity => {
      const config = {
        enabled: $(`earning-${activity.id}-enabled`).checked
      };

      activity.fields.forEach(([key, label]) => {
        const input = $(`earning-${activity.id}-${key}`);
        const value = Number(input.value);

        if (
          input.value.trim() === "" ||
          !Number.isSafeInteger(value) ||
          value < 0
        ) {
          throw new Error(
            `${activity.name}: ${label} must be a valid whole number.`
          );
        }

        if (key === "cooldown" && value < 1) {
          throw new Error(
            `${activity.name}: cooldown must be at least 1 second.`
          );
        }

        if (key === "cooldown" && value > 2592000) {
          throw new Error(
            `${activity.name}: cooldown cannot exceed 30 days.`
          );
        }

        if (key === "success_chance" && value > 100) {
          throw new Error(
            `${activity.name}: success chance cannot exceed 100%.`
          );
        }

        if (value > 2000000000) {
          throw new Error(
            `${activity.name}: value exceeds the Credits limit.`
          );
        }

        config[key] = value;
      });

      if (
        config.minimum !== undefined &&
        config.minimum > config.maximum
      ) {
        throw new Error(
          `${activity.name}: minimum reward cannot exceed maximum reward.`
        );
      }

      if (
        config.fine_minimum !== undefined &&
        config.fine_minimum > config.fine_maximum
      ) {
        throw new Error(
          "Crime: minimum fine cannot exceed maximum fine."
        );
      }

      settings.activities[activity.id] = config;
    });

    return settings;
  }

  async function loadSettings() {
    const button = $("earning-reload");
    if (!button) return;

    button.disabled = true;

    setMessage("Loading earning settings…");

    try {
      const data = await api("/api/owner/economy-settings");

      renderSettings(data.settings);

      setMessage("Earning settings loaded successfully.", "success");

      if (data.updated_at) {
        $("earning-updated").textContent =
          "Last saved: " + new Date(data.updated_at).toLocaleString();
      }
    } catch (error) {
      setMessage(error.message, "error");
      console.error("ONYX Economy Settings:", error);
    } finally {
      button.disabled = false;
    }
  }

  async function saveSettings() {
    const button = $("earning-save");
    if (!button) return;

    button.disabled = true;

    try {
      const settings = readSettings();

      setMessage("Saving ONYX earning settings…");

      const result = await api("/api/owner/economy-settings", {
        method: "PUT",
        body: JSON.stringify(settings)
      });

      renderSettings(result.settings);

      setMessage(
        "SUCCESS — Earning settings saved to the ONYX database.",
        "success"
      );

      $("earning-updated").textContent =
        "Last saved: " + new Date().toLocaleString();
    } catch (error) {
      setMessage(error.message, "error");
      console.error("ONYX Economy Settings:", error);
    } finally {
      button.disabled = false;
    }
  }

  function init() {
    addStyles();
    createPanel();

    if (!$("earning-save")) {
      console.error(
        "ONYX Economy Settings: Panel initialization failed."
      );
      return;
    }

    loadSettings();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
