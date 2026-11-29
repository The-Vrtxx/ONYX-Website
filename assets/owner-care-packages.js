
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);
  const INTERVALS = [15, 30, 60, 120, 360, 720, 1440];

  async function api(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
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

  function setMessage(id, text, error = false) {
    const el = $(id);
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
      <h3>ONYX Care Packages</h3>

      <p>
        Configure ONYX-funded Credit drops. Each enabled destination
        follows its own schedule. The first eligible member to claim
        a package receives the entire reward.
      </p>

      <div class="arcade-status">
        <div>
          <small class="muted">GLOBAL CARE PACKAGE STATUS</small>
          <br>
          <strong id="care-status">Loading…</strong>
        </div>

        <button class="button" id="care-reload" type="button">
          Reload
        </button>
      </div>

      <label class="arcade-toggle">
        <span>Enable care packages globally</span>
        <input id="care-enabled" type="checkbox">
      </label>

      <div class="arcade-number-grid">
        <label class="arcade-field">
          Minimum reward (Credits)
          <input
            id="care-minimum"
            type="number"
            min="1"
            max="2000000000"
            step="1"
            value="100"
          >
        </label>

        <label class="arcade-field">
          Maximum reward (Credits)
          <input
            id="care-maximum"
            type="number"
            min="1"
            max="2000000000"
            step="1"
            value="500"
          >
        </label>
      </div>

      <div class="arcade-actions">
        <button class="button primary" id="care-save" type="button">
          Save Global Settings
        </button>
      </div>

      <div class="message" id="care-message" role="status"></div>

      <div class="arcade-section">
        <h3>Delivery Destinations</h3>

        <p>
          Add the Discord server ID and channel ID where ONYX should post.
          ONYX must be in the server and have permission to view and send
          messages in that channel.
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

          <button class="button primary" type="submit">
            ＋ Add Destination
          </button>
        </form>

        <div class="message" id="care-channel-message" role="status"></div>

        <div
          class="arcade-activity-list"
          id="care-channel-list"
        >
          <div class="arcade-empty">Loading destinations…</div>
        </div>
      </div>

      <div class="arcade-warning">
        Each destination has its own schedule. Interval schedules repeat
        after each drop. Daily schedules use the destination's selected
        time zone. Every package remains claimable for 60 seconds.
      </div>
    `;

    arcadePanel.append(section);

    $("care-reload").addEventListener("click", load);
    $("care-save").addEventListener("click", saveSettings);

    $("care-channel-form").addEventListener(
      "submit",
      addChannel
    );
  }

  function renderSettings(settings) {
    $("care-enabled").checked = Boolean(settings.enabled);
    $("care-minimum").value = settings.minimum;
    $("care-maximum").value = settings.maximum;

    $("care-status").textContent = settings.enabled
      ? "CARE PACKAGES ENABLED"
      : "CARE PACKAGES DISABLED";
  }

  function makeOption(value, label, selected) {
    const option = document.createElement("option");

    option.value = value;
    option.textContent = label;
    option.selected = String(value) === String(selected);

    return option;
  }

  function createDestinationCard(channel) {
    const row = document.createElement("div");

    row.className = "arcade-activity-row";
    row.style.display = "block";
    row.style.padding = "16px";

    const title = document.createElement("strong");

    title.textContent = channel.enabled
      ? "Enabled destination"
      : "Disabled destination";

    const ids = document.createElement("small");

    ids.style.display = "block";
    ids.textContent =
      `Server ID: ${channel.guild_id} · Channel ID: ${channel.channel_id}`;

    const next = document.createElement("small");

    next.style.display = "block";
    next.style.margin = "6px 0 12px";

    next.textContent = channel.next_drop_at
      ? `Next scheduled drop: ${new Date(
          channel.next_drop_at
        ).toLocaleString()}`
      : "Next scheduled drop: Not scheduled";

    const fields = document.createElement("div");

    fields.className = "arcade-number-grid";
    fields.style.marginTop = "12px";

    // Schedule mode
    const modeLabel = document.createElement("label");

    modeLabel.className = "arcade-field";
    modeLabel.textContent = "Schedule type";

    const mode = document.createElement("select");

    mode.append(
      makeOption(
        "interval",
        "Recurring interval",
        channel.schedule_mode || "interval"
      ),
      makeOption(
        "daily",
        "Specific daily times",
        channel.schedule_mode || "interval"
      )
    );

    modeLabel.append(mode);

    // Interval
    const intervalLabel = document.createElement("label");

    intervalLabel.className = "arcade-field";
    intervalLabel.textContent = "Drop interval";

    const interval = document.createElement("select");

    INTERVALS.forEach(minutes => {
      let label;

      if (minutes < 60) {
        label = `Every ${minutes} minutes`;
      } else if (minutes === 60) {
        label = "Every 1 hour";
      } else if (minutes < 1440) {
        label = `Every ${minutes / 60} hours`;
      } else {
        label = "Every 24 hours";
      }

      interval.append(
        makeOption(
          minutes,
          label,
          channel.interval_minutes || 60
        )
      );
    });

    intervalLabel.append(interval);

    // Daily times
    const timesLabel = document.createElement("label");

    timesLabel.className = "arcade-field";
    timesLabel.textContent =
      "Daily drop times (24-hour HH:MM, comma-separated)";

    const times = document.createElement("input");

    times.type = "text";
    times.placeholder = "09:00, 12:00, 18:30";
    times.value = (channel.daily_times || ["12:00"]).join(", ");

    timesLabel.append(times);

    // Time zone
    const zoneLabel = document.createElement("label");

    zoneLabel.className = "arcade-field";
    zoneLabel.textContent = "Time zone (IANA name)";

    const zone = document.createElement("input");

    zone.type = "text";
    zone.placeholder = "America/New_York";
    zone.value = channel.timezone || "America/New_York";

    zoneLabel.append(zone);

    fields.append(
      modeLabel,
      intervalLabel,
      timesLabel,
      zoneLabel
    );

    // Destination enabled toggle
    const toggleLabel = document.createElement("label");

    toggleLabel.className = "arcade-toggle";

    const toggleText = document.createElement("span");
    toggleText.textContent = "Enable this destination";

    const enabled = document.createElement("input");

    enabled.type = "checkbox";
    enabled.checked = Boolean(channel.enabled);

    toggleLabel.append(toggleText, enabled);

    function syncMode() {
      const daily = mode.value === "daily";

      intervalLabel.style.display = daily ? "none" : "";
      timesLabel.style.display = daily ? "" : "none";
    }

    mode.addEventListener("change", syncMode);
    syncMode();

    // Actions
    const actions = document.createElement("div");

    actions.className = "arcade-actions";

    const save = document.createElement("button");

    save.type = "button";
    save.className = "button primary";
    save.textContent = "Save Server Schedule";

    save.addEventListener("click", async () => {
      save.disabled = true;

      try {
        const dailyTimes = times.value
          .split(",")
          .map(value => value.trim())
          .filter(Boolean);

        if (
          mode.value === "daily" &&
          !dailyTimes.length
        ) {
          throw new Error("Enter at least one daily time.");
        }

        if (
          mode.value === "daily" &&
          dailyTimes.some(value =>
            !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
          )
        ) {
          throw new Error(
            "Use 24-hour HH:MM times, for example 09:00, 12:00."
          );
        }

        const timezone = zone.value.trim();

        if (!timezone) {
          throw new Error(
            "Enter a time zone, such as America/New_York."
          );
        }

        await api(
          `/api/owner/care-packages/channels/${channel.guild_id}/${channel.channel_id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              enabled: enabled.checked,
              schedule_mode: mode.value,
              interval_minutes: Number(interval.value),
              daily_times: dailyTimes,
              timezone
            })
          }
        );

        setMessage(
          "care-message",
          "Server schedule saved."
        );

        await load();

      } catch (error) {
        setMessage(
          "care-message",
          error.message,
          true
        );
      } finally {
        save.disabled = false;
      }
    });

    const remove = document.createElement("button");

    remove.type = "button";
    remove.className = "button";
    remove.textContent = "Remove Destination";

    remove.addEventListener("click", () => {
      removeChannel(channel);
    });

    actions.append(save, remove);

    row.append(
      title,
      ids,
      next,
      fields,
      toggleLabel,
      actions
    );

    return row;
  }

  function renderChannels(channels) {
    const list = $("care-channel-list");

    list.replaceChildren();

    if (!channels.length) {
      const empty = document.createElement("div");

      empty.className = "arcade-empty";
      empty.textContent =
        "No care-package destinations have been added.";

      list.append(empty);
      return;
    }

    channels.forEach(channel => {
      list.append(createDestinationCard(channel));
    });
  }

  async function load() {
    setMessage(
      "care-message",
      "Loading care-package settings…"
    );

    try {
      const data = await api("/api/owner/care-packages");

      renderSettings(data.settings);
      renderChannels(data.channels || []);

      setMessage(
        "care-message",
        "Care-package settings loaded."
      );

    } catch (error) {
      setMessage(
        "care-message",
        error.message,
        true
      );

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
        throw new Error(
          "Enter valid whole-number reward amounts."
        );
      }

      if (minimum > maximum) {
        throw new Error(
          "Minimum reward cannot exceed maximum reward."
        );
      }

      const result = await api(
        "/api/owner/care-packages/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            enabled: $("care-enabled").checked,
            minimum,
            maximum
          })
        }
      );

      renderSettings(result.settings);

      setMessage(
        "care-message",
        "Care-package settings saved successfully."
      );

    } catch (error) {
      setMessage(
        "care-message",
        error.message,
        true
      );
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
        throw new Error(
          "Enter a valid Discord server ID."
        );
      }

      if (!/^\d{17,20}$/.test(channelId)) {
        throw new Error(
          "Enter a valid Discord channel ID."
        );
      }

      await api(
        "/api/owner/care-packages/channels",
        {
          method: "POST",
          body: JSON.stringify({
            guild_id: guildId,
            channel_id: channelId
          })
        }
      );

      $("care-guild-id").value = "";
      $("care-channel-id").value = "";

      setMessage(
        "care-channel-message",
        "Destination added successfully."
      );

      await load();

    } catch (error) {
      setMessage(
        "care-channel-message",
        error.message,
        true
      );
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function removeChannel(channel) {
    if (!window.confirm(
      "Remove this care-package destination? This will stop future drops there."
    )) {
      return;
    }

    try {
      await api(
        `/api/owner/care-packages/channels/${channel.guild_id}/${channel.channel_id}`,
        { method: "DELETE" }
      );

      setMessage(
        "care-message",
        "Destination removed."
      );

      await load();

    } catch (error) {
      setMessage(
        "care-message",
        error.message,
        true
      );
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
      setMessage(
        "care-message",
        "Owner access check failed: " + error.message,
        true
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
