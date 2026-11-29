
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);
  const format = new Intl.NumberFormat("en-US");

  async function api(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: {
        "Accept": "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {})
      },
      body: options.body
    });

    let data = {};
    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status}).`);
    }

    return data;
  }

  function message(text, error = false) {
    const el = $("care-message");
    if (!el) return;
    el.textContent = text;
    el.className = error ? "message error" : "message";
  }

  function createPanel() {
    if ($("care-package-manager")) return;

    const arcadePanel = document.querySelector(
      '[data-dashboard-panel="arcade"] .panel'
    );

    if (!arcadePanel) return;

    const section = document.createElement("div");
    section.className = "arcade-section";
    section.id = "care-package-manager";

    section.innerHTML = `
      <h3>Hourly ONYX Care Packages</h3>
      <p>
        Configure automatic ONYX-funded Credit drops. Each enabled destination
        receives a package every 60 minutes. The first eligible member to claim
        it receives the entire reward.
      </p>

      <div class="arcade-status">
        <div>
          <small class="muted">CARE PACKAGE STATUS</small>
          <br>
          <strong id="care-status">Loading…</strong>
        </div>
        <button class="button" id="care-reload" type="button">Reload</button>
      </div>

      <label class="arcade-toggle">
        <span>Enable hourly care packages globally</span>
        <input id="care-enabled" type="checkbox">
      </label>

      <div class="arcade-number-grid">
        <label class="arcade-field">
          Minimum reward (Credits)
          <input id="care-minimum" type="number" min="1" max="2000000000" step="1" value="100">
        </label>

        <label class="arcade-field">
          Maximum reward (Credits)
          <input id="care-maximum" type="number" min="1" max="2000000000" step="1" value="500">
        </label>
      </div>

      <div class="arcade-actions">
        <button class="button primary" id="care-save" type="button">
          Save Care Package Settings
        </button>
      </div>

      <div class="message" id="care-message" role="status"></div>

      <div class="arcade-section">
        <h3>Delivery Destinations</h3>
        <p>
          Add the Discord server ID and the channel ID where ONYX should post
          care packages. The bot must be in the server and have permission to
          view and send messages in the channel.
        </p>

        <form id="care-channel-form" class="team-form">
          <input
            id="care-guild-id"
            inputmode="numeric"
            autocomplete="off"
            placeholder="Discord Server ID"
            aria-label="Discord Server ID"
            required
          >
          <input
            id="care-channel-id"
            inputmode="numeric"
            autocomplete="off"
            placeholder="Discord Channel ID"
            aria-label="Discord Channel ID"
            required
          >
          <button class="button primary" type="submit">＋ Add Destination</button>
        </form>

        <div class="message" id="care-channel-message" role="status"></div>
        <div class="arcade-activity-list" id="care-channel-list">
          <div class="arcade-empty">Loading destinations…</div>
        </div>
      </div>

      <div class="arcade-warning">
        Care packages are funded by ONYX, not by the member who claims them.
        The claim window is 60 seconds, and only one member can win each package.
        The current schedule and claim duration are fixed in the bot.
      </div>
    `;

    arcadePanel.append(section);

    $("care-reload").addEventListener("click", load);
    $("care-save").addEventListener("click", saveSettings);
    $("care-channel-form").addEventListener("submit", addChannel);
  }

  function renderSettings(settings) {
    $("care-enabled").checked = Boolean(settings.enabled);
    $("care-minimum").value = settings.minimum;
    $("care-maximum").value = settings.maximum;

    $("care-status").textContent = settings.enabled
      ? "CARE PACKAGES ENABLED"
      : "CARE PACKAGES DISABLED";
  }

  function renderChannels(channels) {
    const list = $("care-channel-list");
    list.replaceChildren();

    if (!channels.length) {
      const empty = document.createElement("div");
      empty.className = "arcade-empty";
      empty.textContent = "No care-package destinations have been added.";
      list.append(empty);
      return;
    }

    channels.forEach(channel => {
      const row = document.createElement("div");
      row.className = "arcade-activity-row";

      const heading = document.createElement("strong");
      heading.textContent = channel.enabled
        ? "Enabled destination"
        : "Disabled destination";

      const details = document.createElement("small");
      details.textContent =
        `Server ID: ${channel.guild_id} · Channel ID: ${channel.channel_id}`;

      const next = document.createElement("small");
      next.textContent = channel.next_drop_at
        ? "Next scheduled drop: " + new Date(channel.next_drop_at).toLocaleString()
        : "Next scheduled drop: Not scheduled";

      const actions = document.createElement("div");
      actions.className = "arcade-actions";

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button";
      toggle.textContent = channel.enabled ? "Disable" : "Enable";
      toggle.addEventListener("click", () => {
        updateChannel(channel, !channel.enabled);
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button";
      remove.textContent = "Remove";
      remove.addEventListener("click", () => {
        removeChannel(channel);
      });

      actions.append(toggle, remove);
      row.append(heading, details, next, actions);
      list.append(row);
    });
  }

  async function load() {
    message("Loading care-package settings…");

    try {
      const data = await api("/api/owner/care-packages");
      renderSettings(data.settings);
      renderChannels(data.channels || []);
      message("Care-package settings loaded.");
    } catch (error) {
      message(error.message, true);
      $("care-channel-list").textContent =
        "Could not load care-package destinations.";
    }
  }

  async function saveSettings() {
    const button = $("care-save");
    button.disabled = true;

    try {
      const minimum = Number($("care-minimum").value);
      const maximum = Number($("care-maximum").value);

      if (
        !Number.isSafeInteger(minimum) ||
        !Number.isSafeInteger(maximum) ||
        minimum < 1 ||
        maximum < 1 ||
        minimum > 2000000000 ||
        maximum > 2000000000
      ) {
        throw new Error("Enter valid whole-number reward amounts.");
      }

      if (minimum > maximum) {
        throw new Error("Minimum reward cannot exceed maximum reward.");
      }

      const result = await api("/api/owner/care-packages/settings", {
        method: "PATCH",
        body: JSON.stringify({
          enabled: $("care-enabled").checked,
          minimum,
          maximum
        })
      });

      renderSettings(result.settings);
      message("Care-package settings saved successfully.");
    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function addChannel(event) {
    event.preventDefault();

    const button = event.submitter;
    if (button) button.disabled = true;

    try {
      const guildId = $("care-guild-id").value.trim();
      const channelId = $("care-channel-id").value.trim();

      if (!/^\d{17,20}$/.test(guildId)) {
        throw new Error("Enter a valid Discord server ID.");
      }

      if (!/^\d{17,20}$/.test(channelId)) {
        throw new Error("Enter a valid Discord channel ID.");
      }

      await api("/api/owner/care-packages/channels", {
        method: "POST",
        body: JSON.stringify({
          guild_id: guildId,
          channel_id: channelId
        })
      });

      $("care-guild-id").value = "";
      $("care-channel-id").value = "";
      $("care-channel-message").textContent =
        "Destination added successfully.";

      await load();
    } catch (error) {
      $("care-channel-message").textContent = error.message;
      $("care-channel-message").className = "message error";
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function updateChannel(channel, enabled) {
    try {
      await api(
        `/api/owner/care-packages/channels/${channel.guild_id}/${channel.channel_id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ enabled })
        }
      );

      message("Destination updated.");
      await load();
    } catch (error) {
      message(error.message, true);
    }
  }

  async function removeChannel(channel) {
    if (!window.confirm(
      "Remove this care-package destination? This will stop future drops there."
    )) return;

    try {
      await api(
        `/api/owner/care-packages/channels/${channel.guild_id}/${channel.channel_id}`,
        { method: "DELETE" }
      );

      message("Destination removed.");
      await load();
    } catch (error) {
      message(error.message, true);
    }
  }

  async function init() {
    createPanel();

    if (!$("care-package-manager")) return;

    try {
      const access = await api("/api/developer/access");

      if (access.role !== "owner") return;

      await load();
    } catch (error) {
      message("Owner access check failed: " + error.message, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
