
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);

  const FIELDS = {
    challenges_per_day: "daily-challenges-count",
    challenge_xp_reward: "daily-challenges-xp",
    challenge_credit_reward: "daily-challenges-credits",
    completion_bonus_xp: "daily-challenges-bonus-xp",
    completion_bonus_credits: "daily-challenges-bonus-credits"
  };

  const MAX_REWARD = 2000000000;

  let loadedSettings = null;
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

    if (target) {
      target.textContent = message;
    }
  }

  function setBusy(busy) {
    const save = $("daily-challenges-save");
    const reload = $("daily-challenges-reload");

    if (save) save.disabled = busy;
    if (reload) reload.disabled = busy;
  }

  function renderSettings(settings) {
    if (!settings || typeof settings !== "object") {
      throw new Error("The server returned invalid Daily Challenge settings.");
    }

    loadedSettings = {...settings};

    $("daily-challenges-enabled").checked =
      settings.enabled === true;

    $("daily-challenges-timezone").value =
      settings.reset_timezone || "UTC";

    Object.entries(FIELDS).forEach(([key, id]) => {
      const input = $(id);

      if (!input) return;

      input.value = settings[key] ?? 0;
    });

    setUpdated(
      "Settings loaded from the ONYX database."
    );
  }

  function readSettings() {
    if (!loadedSettings) {
      throw new Error(
        "Load the current settings before saving."
      );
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

  async function loadSettings() {
    setBusy(true);
    showMessage("Loading Daily Challenge settings…");

    try {
      const result = await request(
        "/api/owner/daily-challenges"
      );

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
      const settings = readSettings();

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

    const navigationButton = document.querySelector(
      '[data-dashboard-view="daily-challenges"]'
    );

    if (navigationButton) {
      navigationButton.addEventListener(
        "click",
        () => {
          if (!loadedSettings) {
            loadSettings();
          }
        }
      );
    }

    loadSettings();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize
    );
  } else {
    initialize();
  }
})();
