
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const CONFIRMATION = "RESET ONYX PROGRESSION";

  const $ = id => document.getElementById(id);
  const numberFormat = new Intl.NumberFormat("en-US");

  let activePreview = null;
  let historyLoaded = false;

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

  function message(text, error = false) {
    const target = $("reset-message");
    if (!target) return;

    target.textContent = text || "";
    target.className = error ? "message error" : "message";
  }

  function invalidatePreview() {
    activePreview = null;

    const execute = $("reset-execute");
    const result = $("reset-preview-result");

    if (execute) execute.disabled = true;

    if (result) {
      result.replaceChildren();

      const empty = document.createElement("div");
      empty.className = "arcade-empty";
      empty.textContent =
        "Generate a new preview for the selected reset category.";

      result.append(empty);
    }
  }

  function addText(parent, tag, text, className) {
    const element = document.createElement(tag);

    if (className) element.className = className;

    element.textContent = text;
    parent.append(element);

    return element;
  }

  function renderPreview(data) {
    const result = $("reset-preview-result");
    if (!result) return;

    result.replaceChildren();

    const heading = document.createElement("div");
    heading.className = "arcade-activity-row";

    addText(
      heading,
      "strong",
      data.label || data.scope
    );

    addText(
      heading,
      "small",
      "Preview ID: " + data.preview_id
    );

    addText(
      heading,
      "small",
      "Expires: " + new Date(data.expires_at).toLocaleString()
    );

    result.append(heading);

    const counts = data.counts || {};

    Object.entries(counts).forEach(([table, count]) => {
      const row = document.createElement("div");
      row.className = "arcade-activity-row";

      addText(row, "strong", table);

      addText(
        row,
        "small",
        count === null
          ? "Table does not currently exist; it will be skipped."
          : numberFormat.format(Number(count)) + " existing records"
      );

      result.append(row);
    });

    const warning = document.createElement("div");
    warning.className = "arcade-warning";
    warning.textContent =
      data.warning || "Review every affected table before proceeding.";

    result.append(warning);
  }

  async function createPreview() {
    const button = $("reset-preview");
    const scope = $("reset-scope").value;

    invalidatePreview();
    message("Generating reset preview…");

    button.disabled = true;

    try {
      const data = await request("/api/owner/reset/preview", {
        method: "POST",
        body: JSON.stringify({scope})
      });

      if (!data.success || !data.preview_id) {
        throw new Error("The server did not return a valid preview.");
      }

      activePreview = {
        id: data.preview_id,
        scope: data.scope,
        expiresAt: data.expires_at
      };

      renderPreview(data);

      $("reset-execute").disabled = false;

      message(
        "Preview ready. Check the affected records and type the exact confirmation."
      );

    } catch (error) {
      invalidatePreview();
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function executeReset() {
    if (!activePreview) {
      message("Generate a fresh preview before executing a reset.", true);
      return;
    }

    if ($("reset-confirmation").value.trim() !== CONFIRMATION) {
      message("The confirmation text does not match.", true);
      return;
    }

    if (new Date(activePreview.expiresAt).getTime() <= Date.now()) {
      invalidatePreview();
      message("This preview has expired. Generate a new preview.", true);
      return;
    }

    const confirmed = window.confirm(
      "FINAL WARNING\n\n" +
      "You are about to execute: " + activePreview.scope + "\n\n" +
      "This changes global ONYX player data. Continue?"
    );

    if (!confirmed) return;

    const button = $("reset-execute");
    button.disabled = true;

    message("Executing reset. Do not close this page…");

    try {
      const data = await request("/api/owner/reset/execute", {
        method: "POST",
        body: JSON.stringify({
          preview_id: activePreview.id,
          confirmation: CONFIRMATION
        })
      });

      activePreview = null;
      $("reset-confirmation").value = "";

      const result = $("reset-preview-result");
      result.replaceChildren();

      const success = document.createElement("div");
      success.className = "arcade-activity-row";

      addText(success, "strong", "Reset completed successfully.");

      addText(
        success,
        "small",
        data.label || data.scope
      );

      addText(
        success,
        "small",
        "Reset audit entry recorded."
      );

      result.append(success);

      message(
        "Reset completed. The selected global player data has been reset."
      );

      await loadHistory();

    } catch (error) {
      message(error.message, true);
      button.disabled = false;
    }
  }

  async function loadHistory() {
    const list = $("reset-history-list");
    const button = $("reset-history-refresh");

    if (!list) return;

    if (button) button.disabled = true;

    list.replaceChildren();

    try {
      const data = await request("/api/owner/reset/history");
      const history = data.history || [];

      historyLoaded = true;

      if (!history.length) {
        addText(
          list,
          "div",
          "No completed resets have been recorded.",
          "arcade-empty"
        );
        return;
      }

      history.forEach(item => {
        const row = document.createElement("div");
        row.className = "arcade-activity-row";

        addText(
          row,
          "strong",
          item.label || item.scope
        );

        addText(
          row,
          "small",
          "Executed: " +
          (item.executed_at
            ? new Date(item.executed_at).toLocaleString()
            : "Unknown")
        );

        addText(
          row,
          "small",
          "Owner ID: " + item.actor_id
        );

        const counts = item.counts || {};
        const before = counts.before || {};

        Object.entries(before).forEach(([table, count]) => {
          addText(
            row,
            "small",
            table + ": " +
            (count === null
              ? "missing"
              : numberFormat.format(Number(count)) + " records")
          );
        });

        list.append(row);
      });

    } catch (error) {
      historyLoaded = false;

      addText(
        list,
        "div",
        "Could not load reset history: " + error.message,
        "arcade-warning"
      );
    } finally {
      if (button) button.disabled = false;
    }
  }

  function initialize() {
    if (!$("reset-scope")) return;

    $("reset-scope").addEventListener("change", () => {
      invalidatePreview();
      message("Reset category changed. Generate a new preview.");
    });

    $("reset-preview").addEventListener("click", createPreview);
    $("reset-execute").addEventListener("click", executeReset);
    $("reset-history-refresh").addEventListener("click", loadHistory);

    $("reset-confirmation").addEventListener("input", () => {
      if (
        $("reset-confirmation").value.trim() !== CONFIRMATION &&
        activePreview
      ) {
        message("Enter the exact confirmation text to enable execution.");
      } else if (activePreview) {
        message("Confirmation text entered. Review the preview before executing.");
      }
    });

    const resetButton = document.querySelector(
      '[data-dashboard-view="reset"]'
    );

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        if (!historyLoaded) {
          loadHistory();
        }
      });
    }

    // Intentionally do not load history during initialization.
    // The owner must open the Progression Reset page first.
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
