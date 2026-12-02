
(() => {
  "use strict";

  const SELECT_ID = "arcade-control-section-picker";
  const OPTIONS = [
    ["earning", "Earning Settings"],
    ["care", "Care Packages"]
  ];

  function install() {
    const select = document.getElementById(SELECT_ID);
    const root = document.querySelector(
      '[data-dashboard-panel="arcade"] .panel'
    );

    if (!select || !root) return false;

    OPTIONS.forEach(([value, label]) => {
      if (![...select.options].some(option => option.value === value)) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.append(option);
      }
    });

    const earning = document.getElementById("owner-earning-controls");
    if (earning) {
      earning.dataset.arcadeControlSection = "earning";
    }

    const care = document.getElementById("care-package-manager");
    if (care) {
      care.dataset.arcadeControlSection = "care";
    }

    const selected = select.value || "global";

    root.querySelectorAll("[data-arcade-control-section]")
      .forEach(section => {
        section.hidden =
          section.dataset.arcadeControlSection !== selected;
      });

    return true;
  }

  function start() {
    const root = document.querySelector(
      '[data-dashboard-panel="arcade"] .panel'
    );

    if (!root) return;

    install();

    const observer = new MutationObserver(() => install());
    observer.observe(root, {
      childList: true,
      subtree: true
    });

    const select = document.getElementById(SELECT_ID);

    if (select && !select.dataset.extraPagesBound) {
      select.dataset.extraPagesBound = "true";
      select.addEventListener("change", install);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
