
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);

  const MAX_REWARD = 2000000000;
  const MAX_GOAL = 1000000;
  const MAX_CUSTOM = 50;

  const FIELDS = {
    challenges_per_day: "daily-challenges-count",
    challenge_xp_reward: "daily-challenges-xp",
    challenge_credit_reward: "daily-challenges-credits",
    completion_bonus_xp: "daily-challenges-bonus-xp",
    completion_bonus_credits: "daily-challenges-bonus-credits"
  };

  const METRICS = {
    commands_used: "Commands used",
    unique_commands: "Different commands used",
    messages_sent: "Messages sent",
    credits_earned: "Credits earned",
    arcade_games: "Arcade games played",
    arcade_wins: "Arcade games won",
    fish_success: "Successful fishing",
    hunt_success: "Successful hunts",
    search_success: "Successful searches",
    xp_earned: "Global XP earned"
  };

  const BUILTINS = [
    {
      id: "use_commands_10",
      title: "Command Explorer",
      description: "Successfully use 10 ONYX commands.",
      metric: "commands_used",
      goal: 10,
      category: "Commands",
      icon: "⌨️"
    },
    {
      id: "use_commands_20",
      title: "Command Power User",
      description: "Successfully use 20 ONYX commands.",
      metric: "commands_used",
      goal: 20,
      category: "Commands",
      icon: "⚡"
    },
    {
      id: "different_commands_3",
      title: "Branch Out",
      description: "Successfully use 3 different ONYX commands.",
      metric: "unique_commands",
      goal: 3,
      category: "Commands",
      icon: "🧭"
    },
    {
      id: "different_commands_5",
      title: "ONYX Adventurer",
      description: "Successfully use 5 different ONYX commands.",
      metric: "unique_commands",
      goal: 5,
      category: "Commands",
      icon: "🌟"
    },
    {
      id: "send_messages_20",
      title: "Active Member",
      description: "Send 20 messages in a server with ONYX.",
      metric: "messages_sent",
      goal: 20,
      category: "Social",
      icon: "💬"
    },
    {
      id: "send_messages_40",
      title: "Conversation Starter",
      description: "Send 40 messages in a server with ONYX.",
      metric: "messages_sent",
      goal: 40,
      category: "Social",
      icon: "🗨️"
    },
    {
      id: "earn_credits_250",
      title: "Pocket Change",
      description: "Earn 250 ONYX Credits.",
      metric: "credits_earned",
      goal: 250,
      category: "Economy",
      icon: "🪙"
    },
    {
      id: "earn_credits_500",
      title: "Credit Collector",
      description: "Earn 500 ONYX Credits.",
      metric: "credits_earned",
      goal: 500,
      category: "Economy",
      icon: "💰"
    },
    {
      id: "play_arcade_3",
      title: "Arcade Regular",
      description: "Play 3 arcade rounds.",
      metric: "arcade_games",
      goal: 3,
      category: "Arcade",
      icon: "🕹️"
    },
    {
      id: "play_arcade_5",
      title: "Arcade Enthusiast",
      description: "Play 5 arcade rounds.",
      metric: "arcade_games",
      goal: 5,
      category: "Arcade",
      icon: "🎮"
    },
    {
      id: "win_arcade_2",
      title: "On a Roll",
      description: "Win 2 arcade rounds.",
      metric: "arcade_wins",
      goal: 2,
      category: "Arcade",
      icon: "🏆"
    },
    {
      id: "win_arcade_3",
      title: "Arcade Champion",
      description: "Win 3 arcade rounds.",
      metric: "arcade_wins",
      goal: 3,
      category: "Arcade",
      icon: "🥇"
    },
    {
      id: "fish_3",
      title: "Gone Fishing",
      description: "Successfully fish 3 times.",
      metric: "fish_success",
      goal: 3,
      category: "Activities",
      icon: "🎣"
    },
    {
      id: "fish_5",
      title: "Fishing Fanatic",
      description: "Successfully fish 5 times.",
      metric: "fish_success",
      goal: 5,
      category: "Activities",
      icon: "🐟"
    },
    {
      id: "hunt_2",
      title: "Hunter's Call",
      description: "Complete 2 successful hunts.",
      metric: "hunt_success",
      goal: 2,
      category: "Activities",
      icon: "🏹"
    },
    {
      id: "hunt_3",
      title: "Skilled Hunter",
      description: "Complete 3 successful hunts.",
      metric: "hunt_success",
      goal: 3,
      category: "Activities",
      icon: "🐺"
    },
    {
      id: "search_3",
      title: "Treasure Seeker",
      description: "Complete 3 successful searches.",
      metric: "search_success",
      goal: 3,
      category: "Activities",
      icon: "🔎"
    },
    {
      id: "search_5",
      title: "Master Explorer",
      description: "Complete 5 successful searches.",
      metric: "search_success",
      goal: 5,
      category: "Activities",
      icon: "🗺️"
    },
    {
      id: "earn_xp_250",
      title: "Growing Stronger",
      description: "Earn 250 global ONYX XP.",
      metric: "xp_earned",
      goal: 250,
      category: "Progression",
      icon: "✨"
    },
    {
      id: "earn_xp_500",
      title: "XP Grinder",
      description: "Earn 500 global ONYX XP.",
      metric: "xp_earned",
      goal: 500,
      category: "Progression",
      icon: "🚀"
    }
  ];

  let loadedSettings = null;
  let customChallenges = [];
  let initialized = false;

  async function request(path, options = {}) {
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

  function showMessage(message, type = "") {
    const target = $("daily-challenges-message");
    if (!target) return;

    target.textContent = message;
    target.className = `message ${type}`;
  }

  function setUpdated(message) {
    const target = $("daily-challenges-updated");
    if (target) target.textContent = message;
  }

  function setBusy(busy) {
    const save = $("daily-challenges-save");
    const reload = $("daily-challenges-reload");

    if (save) save.disabled = busy;
    if (reload) reload.disabled = busy;
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function makeField(labelText, value, options = {}) {
    const label = makeElement("label", "arcade-field", labelText);
    const input = makeElement("input");

    input.type = options.type || "text";
    input.value = value ?? "";
    input.dataset.field = options.field || "";
    input.maxLength = options.maxLength || 180;

    if (options.type === "number") {
      input.min = options.min ?? 1;
      input.max = options.max ?? MAX_GOAL;
      input.step = "1";
    }

    label.appendChild(input);
    return label;
  }

  function makeMetricSelect(value) {
    const select = makeElement("select");
    select.dataset.field = "metric";

    Object.entries(METRICS).forEach(([key, label]) => {
      const option = makeElement("option", "", label);
      option.value = key;
      option.selected = key === value;
      select.appendChild(option);
    });

    return select;
  }

  function renderBuiltins(settings) {
    const container = $("daily-challenges-builtins");
    if (!container) return;

    container.replaceChildren();

    const disabled = new Set(
      settings.disabled_challenges || []
    );

    const overrides = settings.challenge_overrides || {};

    BUILTINS.forEach(challenge => {
      const edited = {
        ...challenge,
        ...(overrides[challenge.id] || {})
      };

      const card = makeElement("article", "daily-challenge-manager-card");
      card.dataset.challengeId = challenge.id;

      const header = makeElement("div", "daily-challenge-manager-header");

      const identity = makeElement("div");
      identity.appendChild(
        makeElement("strong", "", `${edited.icon} ${edited.title}`)
      );
      identity.appendChild(
        makeElement("small", "muted", `ID: ${challenge.id}`)
      );

      const toggleLabel = makeElement("label", "arcade-toggle");
      toggleLabel.appendChild(makeElement("span", "", "Enabled"));

      const toggle = makeElement("input");
      toggle.type = "checkbox";
      toggle.checked = !disabled.has(challenge.id);
      toggle.dataset.field = "enabled";

      toggleLabel.appendChild(toggle);
      header.append(identity, toggleLabel);

      const fields = makeElement("div", "arcade-number-grid");

      fields.append(
        makeField("Challenge title", edited.title, {
          field: "title",
          maxLength: 60
        }),
        makeField("Description", edited.description, {
          field: "description",
          maxLength: 180
        }),
        makeField("Goal", edited.goal, {
          field: "goal",
          type: "number",
          min: 1,
          max: MAX_GOAL
        }),
        makeField("Category", edited.category, {
          field: "category",
          maxLength: 30
        }),
        makeField("Icon", edited.icon, {
          field: "icon",
          maxLength: 16
        })
      );

      const metric = makeElement(
        "p",
        "muted",
        `Activity metric: ${METRICS[challenge.metric]} (cannot be changed)`
      );

      card.append(header, fields, metric);
      container.appendChild(card);
    });
  }

  function renderCustomChallenges() {
    const container = $("daily-challenges-custom-list");
    const count = $("daily-challenges-custom-count");

    if (!container) return;

    container.replaceChildren();

    if (count) {
      count.textContent = `${customChallenges.length} / ${MAX_CUSTOM}`;
    }

    if (!customChallenges.length) {
      container.appendChild(
        makeElement(
          "p",
          "muted",
          "No custom challenges yet. Create one below."
        )
      );
      return;
    }

    customChallenges.forEach((challenge, index) => {
      const card = makeElement("article", "daily-challenge-manager-card");
      card.dataset.customIndex = String(index);

      const header = makeElement("div", "daily-challenge-manager-header");
      header.appendChild(
        makeElement(
          "strong",
          "",
          `${challenge.icon || "🎯"} ${challenge.title}`
        )
      );

      const enabledLabel = makeElement("label", "arcade-toggle");
      enabledLabel.appendChild(makeElement("span", "", "Enabled"));

      const enabled = makeElement("input");
      enabled.type = "checkbox";
      enabled.checked = !(
        loadedSettings?.disabled_challenges || []
      ).includes(challenge.id);
      enabled.dataset.field = "enabled";

      enabledLabel.appendChild(enabled);
      header.appendChild(enabledLabel);

      const fields = makeElement("div", "arcade-number-grid");

      fields.append(
        makeField("Challenge title", challenge.title, {
          field: "title",
          maxLength: 60
        }),
        makeField("Description", challenge.description, {
          field: "description",
          maxLength: 180
        })
      );

      const metricLabel = makeElement("label", "arcade-field", "Activity metric");
      metricLabel.appendChild(makeMetricSelect(challenge.metric));
      fields.appendChild(metricLabel);

      fields.append(
        makeField("Goal", challenge.goal, {
          field: "goal",
          type: "number",
          min: 1,
          max: MAX_GOAL
        }),
        makeField("Category", challenge.category || "Custom", {
          field: "category",
          maxLength: 30
        }),
        makeField("Icon", challenge.icon || "🎯", {
          field: "icon",
          maxLength: 16
        })
      );

      const idText = makeElement(
        "small",
        "muted",
        `ID: ${challenge.id}`
      );

      const actions = makeElement("div", "arcade-actions");
      const deleteButton = makeElement(
        "button",
        "button",
        "Delete challenge"
      );
      deleteButton.type = "button";
      deleteButton.dataset.action = "delete-custom";
      deleteButton.dataset.index = String(index);

      actions.appendChild(deleteButton);
      card.append(header, fields, idText, actions);
      container.appendChild(card);
    });
  }

  function renderSettings(settings) {
    if (!settings || typeof settings !== "object") {
      throw new Error("The server returned invalid Daily Challenge settings.");
    }

    loadedSettings = {
      ...settings,
      disabled_challenges: [
        ...(settings.disabled_challenges || [])
      ],
      challenge_overrides: {
        ...(settings.challenge_overrides || {})
      }
    };

    customChallenges = Array.isArray(settings.custom_challenges)
      ? settings.custom_challenges.map(item => ({...item}))
      : [];

    $("daily-challenges-enabled").checked =
      settings.enabled === true;

    $("daily-challenges-timezone").value =
      settings.reset_timezone || "UTC";

    Object.entries(FIELDS).forEach(([key, id]) => {
      const input = $(id);
      if (input) input.value = settings[key] ?? 0;
    });

    renderBuiltins(loadedSettings);
    renderCustomChallenges();

    setUpdated("Settings loaded from the ONYX database.");
  }

  function readBaseSettings() {
    if (!loadedSettings) {
      throw new Error("Load the current settings before saving.");
    }

    const settings = {
      enabled: $("daily-challenges-enabled").checked,
      reset_timezone: $("daily-challenges-timezone").value
    };

    for (const [key, id] of Object.entries(FIELDS)) {
      const input = $(id);
      const raw = input.value.trim();
      const value = Number(raw);

      if (
        raw === "" ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > MAX_REWARD
      ) {
        throw new Error(
          `${input.labels?.[0]?.textContent.trim() || key} must be a whole number from 0 to ${MAX_REWARD.toLocaleString()}.`
        );
      }

      if (
        key === "challenges_per_day" &&
        (value < 1 || value > 10)
      ) {
        throw new Error(
          "Challenges per day must be between 1 and 10."
        );
      }

      settings[key] = value;
    }

    if (!["UTC", "America/New_York"].includes(settings.reset_timezone)) {
      throw new Error("Choose a supported reset timezone.");
    }

    return settings;
  }

  function readChallengeManager() {
    const disabled = [];
    const overrides = {};

    document.querySelectorAll(
      "#daily-challenges-builtins [data-challenge-id]"
    ).forEach(card => {
      const id = card.dataset.challengeId;
      const enabled = card.querySelector('[data-field="enabled"]');

      if (!enabled?.checked) disabled.push(id);

      const values = {};

      card.querySelectorAll("[data-field]").forEach(input => {
        if (input.dataset.field === "enabled") return;

        const field = input.dataset.field;
        let value = input.value.trim();

        if (field === "goal") {
          value = Number(value);

          if (
            !Number.isSafeInteger(value) ||
            value < 1 ||
            value > MAX_GOAL
          ) {
            throw new Error(`${id}: goal must be between 1 and ${MAX_GOAL.toLocaleString()}.`);
          }
        }

        if (!value) {
          throw new Error(`${id}: ${field} cannot be empty.`);
        }

        values[field] = value;
      });

      const original = BUILTINS.find(item => item.id === id);

      const changed = {};

      ["title", "description", "goal", "category", "icon"].forEach(field => {
        if (values[field] !== original[field]) {
          changed[field] = values[field];
        }
      });

      if (Object.keys(changed).length) {
        overrides[id] = changed;
      }
    });

    const custom = [];

    document.querySelectorAll(
      "#daily-challenges-custom-list [data-custom-index]"
    ).forEach(card => {
      const index = Number(card.dataset.customIndex);
      const original = customChallenges[index];

      if (!original) return;

      const values = {
        id: original.id
      };

      card.querySelectorAll("[data-field]").forEach(input => {
        const field = input.dataset.field;

        if (field === "enabled") {
          if (!input.checked) disabled.push(original.id);
          return;
        }

        let value = input.value.trim();

        if (field === "goal") {
          value = Number(value);

          if (
            !Number.isSafeInteger(value) ||
            value < 1 ||
            value > MAX_GOAL
          ) {
            throw new Error(`${original.title}: goal must be between 1 and ${MAX_GOAL.toLocaleString()}.`);
          }
        }

        if (!value) {
          throw new Error(`${original.title}: ${field} cannot be empty.`);
        }

        values[field] = value;
      });

      custom.push(values);
    });

    return {
      disabled_challenges: [...new Set(disabled)],
      challenge_overrides: overrides,
      custom_challenges: custom
    };
  }

  function addCustomChallenge() {
    if (customChallenges.length >= MAX_CUSTOM) {
      showMessage(
        `You can create up to ${MAX_CUSTOM} custom challenges.`,
        "error"
      );
      return;
    }

    const title = $("daily-challenges-new-title")?.value.trim();
    const description = $("daily-challenges-new-description")?.value.trim();
    const metric = $("daily-challenges-new-metric")?.value;
    const goal = Number($("daily-challenges-new-goal")?.value);
    const category = $("daily-challenges-new-category")?.value.trim() || "Custom";
    const icon = $("daily-challenges-new-icon")?.value.trim() || "🎯";

    if (!title || title.length > 60) {
      showMessage("Enter a title between 1 and 60 characters.", "error");
      return;
    }

    if (!description || description.length > 180) {
      showMessage("Enter a description between 1 and 180 characters.", "error");
      return;
    }

    if (!METRICS[metric]) {
      showMessage("Choose a supported activity metric.", "error");
      return;
    }

    if (
      !Number.isSafeInteger(goal) ||
      goal < 1 ||
      goal > MAX_GOAL
    ) {
      showMessage(`Goal must be between 1 and ${MAX_GOAL.toLocaleString()}.`, "error");
      return;
    }

    if (category.length > 30 || icon.length > 16) {
      showMessage("Category or icon is too long.", "error");
      return;
    }

    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40);

    const safeBase = base.length >= 3 ? base : "new_challenge";
    const idBase = `custom_${safeBase}`;
    let id = idBase;
    let suffix = 2;

    const used = new Set(customChallenges.map(item => item.id));

    while (used.has(id) || BUILTINS.some(item => item.id === id)) {
      id = `${idBase}_${suffix++}`;
    }

    customChallenges.push({
      id,
      title,
      description,
      metric,
      goal,
      category,
      icon
    });

    const formIds = [
      "daily-challenges-new-title",
      "daily-challenges-new-description",
      "daily-challenges-new-goal",
      "daily-challenges-new-category",
      "daily-challenges-new-icon"
    ];

    formIds.forEach(id => {
      const input = $(id);
      if (input) input.value = "";
    });

    if ($("daily-challenges-new-goal")) {
      $("daily-challenges-new-goal").value = "1";
    }

    renderCustomChallenges();

    showMessage(
      "Custom challenge added. Save Daily Challenge Settings to apply it.",
      "success"
    );
  }

  async function loadSettings() {
    setBusy(true);
    showMessage("Loading Daily Challenge settings…");

    try {
      const result = await request("/api/owner/daily-challenges");

      renderSettings(result.settings);

      showMessage(
        "Daily Challenge settings loaded successfully.",
        "success"
      );

      if (result.updated_at) {
        setUpdated(
          "Last saved: " +
          new Date(result.updated_at).toLocaleString()
        );
      } else {
        setUpdated("Using default Daily Challenge settings.");
      }

    } catch (error) {
      showMessage(error.message, "error");
      console.error("ONYX Daily Challenges:", error);

    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    setBusy(true);

    try {
      const settings = {
        ...readBaseSettings(),
        ...readChallengeManager()
      };

      showMessage("Saving Daily Challenge settings…");

      const result = await request(
        "/api/owner/daily-challenges",
        {
          method: "PUT",
          body: JSON.stringify(settings)
        }
      );

      renderSettings(result.settings);

      showMessage(
        "Daily Challenge settings saved successfully.",
        "success"
      );

      setUpdated(
        "Last saved: " +
        new Date().toLocaleString()
      );

    } catch (error) {
      showMessage(error.message, "error");
      console.error("ONYX Daily Challenges:", error);

    } finally {
      setBusy(false);
    }
  }

  function handleCustomListClick(event) {
    const button = event.target.closest(
      '[data-action="delete-custom"]'
    );

    if (!button) return;

    const index = Number(button.dataset.index);

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= customChallenges.length
    ) {
      return;
    }

    const removed = customChallenges.splice(index, 1)[0];

    loadedSettings.disabled_challenges =
      (loadedSettings.disabled_challenges || []).filter(
        id => id !== removed.id
      );

    renderCustomChallenges();

    showMessage(
      "Custom challenge removed. Save Daily Challenge Settings to apply the change.",
      "success"
    );
  }

  function initialize() {
    if (initialized) return;
    if (!$("daily-challenges-save")) return;

    initialized = true;

    $("daily-challenges-save").addEventListener(
      "click",
      saveSettings
    );

    $("daily-challenges-reload").addEventListener(
      "click",
      loadSettings
    );

    $("daily-challenges-add-custom")?.addEventListener(
      "click",
      addCustomChallenge
    );

    $("daily-challenges-custom-list")?.addEventListener(
      "click",
      handleCustomListClick
    );

    const navigationButton = document.querySelector(
      '[data-dashboard-view="daily-challenges"]'
    );

    if (navigationButton) {
      navigationButton.addEventListener("click", () => {
        if (!loadedSettings) loadSettings();
      });
    }

    loadSettings();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
