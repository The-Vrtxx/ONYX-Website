
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const container = document.getElementById("leveling-control-center");

  if (!container) return;

  const numberFormat = new Intl.NumberFormat("en-US");

  const DEFAULTS = {
    min_xp: 15,
    max_xp: 25,
    cooldown_seconds: 60,
    double_xp_enabled: false,
    rankup_announcements_enabled: true,

    voice_enabled: true,
    voice_xp: 25,
    voice_interval_minutes: 5,
    voice_daily_cap: 240,

    reaction_enabled: true,
    reaction_xp: 10,
    reaction_daily_cap: 50,

    daily_enabled: true,
    daily_xp: 250,

    weekly_enabled: true,
    weekly_xp: 800,

    arcade_enabled: true,
    arcade_win_xp: 30,
    arcade_loss_xp: 15,
    arcade_push_xp: 0,

    achievement_enabled: true,
    achievement_bronze_xp: 100,
    achievement_silver_xp: 200,
    achievement_gold_xp: 400,
    achievement_diamond_xp: 700
  };

  const FIELD_GROUPS = [
    {
      title: "Messages",
      description: "Control XP earned through regular Discord messages.",
      fields: [
        ["min_xp", "Minimum XP per message", 1, 1000],
        ["max_xp", "Maximum XP per message", 1, 1000],
        ["cooldown_seconds", "Message XP cooldown (seconds)", 5, 86400]
      ]
    },
    {
      title: "Voice Activity",
      description: "Control XP earned while members participate in voice channels.",
      toggle: ["voice_enabled", "Voice XP enabled"],
      fields: [
        ["voice_xp", "XP per voice interval", 0, 10000],
        ["voice_interval_minutes", "Interval (minutes)", 1, 60],
        ["voice_daily_cap", "Daily voice XP cap", 0, 1000000]
      ]
    },
    {
      title: "Reactions",
      description: "Control XP earned through eligible reactions.",
      toggle: ["reaction_enabled", "Reaction XP enabled"],
      fields: [
        ["reaction_xp", "XP per reaction", 0, 10000],
        ["reaction_daily_cap", "Daily reaction XP cap", 0, 1000000]
      ]
    },
    {
      title: "Daily Reward",
      description: "Configure the XP awarded when a member claims their daily reward.",
      toggle: ["daily_enabled", "Daily XP enabled"],
      fields: [
        ["daily_xp", "Daily reward XP", 0, 1000000]
      ]
    },
    {
      title: "Weekly Reward",
      description: "Configure the XP awarded when a member claims their weekly reward.",
      toggle: ["weekly_enabled", "Weekly XP enabled"],
      fields: [
        ["weekly_xp", "Weekly reward XP", 0, 1000000]
      ]
    },
    {
      title: "Arcade Games",
      description: "Set different XP rewards for arcade wins, losses, and pushes.",
      toggle: ["arcade_enabled", "Arcade XP enabled"],
      fields: [
        ["arcade_win_xp", "Win XP", 0, 1000000],
        ["arcade_loss_xp", "Loss XP", 0, 1000000],
        ["arcade_push_xp", "Push / tie XP", 0, 1000000]
      ]
    },
    {
      title: "Achievement Rewards",
      description: "Set XP rewards by achievement tier.",
      toggle: ["achievement_enabled", "Achievement XP enabled"],
      fields: [
        ["achievement_bronze_xp", "Bronze achievement XP", 0, 1000000],
        ["achievement_silver_xp", "Silver achievement XP", 0, 1000000],
        ["achievement_gold_xp", "Gold achievement XP", 0, 1000000],
        ["achievement_diamond_xp", "Diamond achievement XP", 0, 1000000]
      ]
    }
  ];

  function element(tag, attributes = {}, text = "") {
    const node = document.createElement(tag);

    Object.entries(attributes).forEach(([key, value]) => {
      node.setAttribute(key, value);
    });

    if (text !== "") node.textContent = text;

    return node;
  }

  async function request(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? {"Content-Type": "application/json"} : {})
      },
      body: options.body
    });

    let data = {};

    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(data.error || "Request failed.");
    }

    return data;
  }

  function showMessage(message, isError = false) {
    const status = document.getElementById("leveling-status");

    if (!status) return;

    status.textContent = message;
    status.className = isError ? "message error" : "message";
  }

  function createStat(label, id) {
    const card = element("div", {class: "stat-card"});

    card.append(
      element("span", {}, label),
      element("strong", {id}, "—")
    );

    return card;
  }

  function createSection(title, description) {
    const section = element("section", {
      class: "wide",
      style: [
        "padding:18px",
        "border:1px solid var(--border)",
        "border-radius:14px",
        "margin-top:8px"
      ].join(";")
    });

    const heading = element("h3", {}, title);
    heading.style.margin = "0 0 6px";

    const help = element("p", {
      class: "muted"
    }, description);

    help.style.margin = "0 0 16px";

    section.append(heading, help);

    return section;
  }

  function createToggle(fieldName, labelText) {
    const wrapper = element("label", {
      class: "wide",
      style: [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:12px",
        "padding:12px",
        "border:1px solid var(--border)",
        "border-radius:10px",
        "cursor:pointer"
      ].join(";")
    });

    const text = element("span", {}, labelText);

    const input = element("input", {
      type: "checkbox",
      id: "leveling-" + fieldName,
      style: "width:20px;height:20px;accent-color:var(--accent);"
    });

    wrapper.append(text, input);

    return {
      wrapper,
      input,
      fieldName
    };
  }

  function createNumberField(fieldName, labelText, min, max) {
    const wrapper = element("label");

    wrapper.append(
      element("span", {}, labelText)
    );

    const input = element("input", {
      type: "number",
      id: "leveling-" + fieldName,
      min: String(min),
      max: String(max),
      step: "1",
      required: "required"
    });

    const hint = element(
      "small",
      {},
      `Allowed range: ${numberFormat.format(min)}–${numberFormat.format(max)}`
    );

    hint.style.color = "var(--muted)";

    wrapper.append(input, hint);

    return {
      wrapper,
      input,
      fieldName,
      min,
      max
    };
  }

  function buildInterface() {
    container.replaceChildren();

    const form = element("form", {
      id: "global-leveling-form",
      class: "asset-form"
    });

    const description = element(
      "p",
      {class: "muted wide"},
      "Manage global XP rewards across ONYX. Changes apply to the shared leveling system and do not reset existing levels, Prestige, titles, or inventories."
    );

    form.append(description);

    const summary = element("div", {
      class: "stat-grid wide"
    });

    summary.append(
      createStat("Message XP Range", "summary-message-xp"),
      createStat("Voice XP", "summary-voice-xp"),
      createStat("Reaction XP", "summary-reaction-xp"),
      createStat("Double XP", "summary-double-xp")
    );

    const numericFields = {};
    const toggleFields = {};

    // Message XP and global Double XP.
    const messageSection = createSection(
      "Message XP",
      "Control how much XP members earn from messages and how frequently they can earn it."
    );

    const messageGrid = element("div", {
      class: "asset-form"
    });

    [
      ["min_xp", "Minimum XP per message", 1, 1000],
      ["max_xp", "Maximum XP per message", 1, 1000],
      ["cooldown_seconds", "XP cooldown (seconds)", 5, 86400]
    ].forEach(([key, label, min, max]) => {
      const field = createNumberField(key, label, min, max);
      numericFields[key] = field;
      messageGrid.append(field.wrapper);
    });

    const doubleXP = createToggle(
      "double_xp_enabled",
      "Global Double XP"
    );

    toggleFields.double_xp_enabled = doubleXP;

    const rankupAnnouncements = createToggle(
      "rankup_announcements_enabled",
      "Rank-Up Announcements Enabled"
    );

    toggleFields.rankup_announcements_enabled = rankupAnnouncements;

    messageSection.append(
      messageGrid,
      doubleXP.wrapper,
      rankupAnnouncements.wrapper
    );

    form.append(messageSection);

    // Other XP categories.
    FIELD_GROUPS.slice(1).forEach(group => {
      const section = createSection(
        group.title,
        group.description
      );

      if (group.toggle) {
        const toggle = createToggle(
          group.toggle[0],
          group.toggle[1]
        );

        toggleFields[group.toggle[0]] = toggle;
        section.append(toggle.wrapper);
      }

      const grid = element("div", {
        class: "asset-form",
        style: "margin-top:12px;"
      });

      group.fields.forEach(([key, label, min, max]) => {
        const field = createNumberField(key, label, min, max);

        numericFields[key] = field;
        grid.append(field.wrapper);
      });

      section.append(grid);
      form.append(section);
    });

    const buttons = element("div", {
      class: "asset-form-buttons wide"
    });

    const save = element(
      "button",
      {
        type: "submit",
        class: "button primary",
        id: "save-global-leveling"
      },
      "Save all XP settings"
    );

    const reload = element(
      "button",
      {
        type: "button",
        class: "secondary-button",
        id: "reload-global-leveling"
      },
      "Reload settings"
    );

    buttons.append(save, reload);
    form.append(buttons);

    const status = element("div", {
      id: "leveling-status",
      class: "message",
      role: "status",
      "aria-live": "polite"
    });

    const updated = element("div", {
      id: "leveling-updated",
      class: "status-line"
    });

    container.append(summary, form, status, updated);

    form.addEventListener("submit", async event => {
      event.preventDefault();

      const payload = {};

      for (const [key, field] of Object.entries(numericFields)) {
        const value = Number(field.input.value);

        if (!Number.isInteger(value)) {
          return showMessage(
            `${field.input.previousSibling.textContent} must be a whole number.`,
            true
          );
        }

        if (value < field.min || value > field.max) {
          return showMessage(
            `${field.input.previousSibling.textContent} must be between ${field.min} and ${field.max}.`,
            true
          );
        }

        payload[key] = value;
      }

      if (payload.min_xp > payload.max_xp) {
        return showMessage(
          "Minimum message XP cannot exceed maximum message XP.",
          true
        );
      }

      Object.entries(toggleFields).forEach(([key, field]) => {
        payload[key] = field.input.checked;
      });

      save.disabled = true;
      reload.disabled = true;

      showMessage("Saving all global XP settings…");

      try {
        const result = await request(
          "/api/owner/leveling/settings",
          {
            method: "PUT",
            body: JSON.stringify(payload)
          }
        );

        displaySettings(result.settings);

        showMessage(
          "All global XP settings saved successfully."
        );
      } catch (error) {
        showMessage(error.message, true);
      } finally {
        save.disabled = false;
        reload.disabled = false;
      }
    });

    reload.addEventListener("click", loadSettings);
  }

  function displaySettings(settings) {
    if (!settings) return;

    const values = {
      ...DEFAULTS,
      ...settings
    };

    Object.entries(DEFAULTS).forEach(([key, defaultValue]) => {
      const input = document.getElementById("leveling-" + key);

      if (!input) return;

      if (typeof defaultValue === "boolean") {
        input.checked = Boolean(values[key]);
      } else {
        input.value = values[key];
      }
    });

    const messageSummary = document.getElementById(
      "summary-message-xp"
    );

    const voiceSummary = document.getElementById(
      "summary-voice-xp"
    );

    const reactionSummary = document.getElementById(
      "summary-reaction-xp"
    );

    const doubleSummary = document.getElementById(
      "summary-double-xp"
    );

    if (messageSummary) {
      messageSummary.textContent =
        `${numberFormat.format(values.min_xp)}–${numberFormat.format(values.max_xp)}`;
    }

    if (voiceSummary) {
      voiceSummary.textContent = values.voice_enabled
        ? `${numberFormat.format(values.voice_xp)} / ${values.voice_interval_minutes} min`
        : "Disabled";
    }

    if (reactionSummary) {
      reactionSummary.textContent = values.reaction_enabled
        ? `${numberFormat.format(values.reaction_xp)} / reaction`
        : "Disabled";
    }

    if (doubleSummary) {
      doubleSummary.textContent = values.double_xp_enabled
        ? "Enabled (2×)"
        : "Disabled";
    }

    const updated = document.getElementById("leveling-updated");

    if (updated) {
      updated.textContent = values.updated_at
        ? "Last updated: " + new Date(values.updated_at).toLocaleString()
        : "Using default global leveling settings.";
    }
  }

  async function loadSettings() {
    const reload = document.getElementById(
      "reload-global-leveling"
    );

    const save = document.getElementById(
      "save-global-leveling"
    );

    if (reload) reload.disabled = true;
    if (save) save.disabled = true;

    showMessage("Loading global XP settings…");

    try {
      const result = await request(
        "/api/owner/leveling/settings"
      );

      displaySettings(result.settings);

      showMessage("Global XP settings loaded.");
    } catch (error) {
      showMessage(error.message, true);
    } finally {
      if (reload) reload.disabled = false;
      if (save) save.disabled = false;
    }
  }

  async function initialize() {
    try {
      const access = await request("/api/developer/access");

      if (!access.authorized || access.role !== "owner") {
        container.textContent =
          "These global leveling controls are available to the ONYX owner only.";
        return;
      }

      buildInterface();
      await loadSettings();

      const levelingButton = document.querySelector(
        '[data-dashboard-view="leveling"]'
      );

      if (levelingButton) {
        levelingButton.addEventListener("click", loadSettings);
      }

    } catch (error) {
      container.textContent =
        "Could not initialize global leveling controls: " + error.message;
    }
  }

  initialize();
})();
