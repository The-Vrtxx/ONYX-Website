
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const GAMES = [
    ["blackjack", "Blackjack"],
    ["baccarat", "Baccarat"],
    ["slots", "Slots"],
    ["dice", "Dice"],
    ["betflip", "Betflip"],
    ["mines", "Mines"],
    ["roulette", "Roulette"],
    ["crash", "Crash"],
    ["higher_lower", "Higher or Lower"]
  ];

  const $ = id => document.getElementById(id);
  let config = null;

  async function api(path, options = {}) {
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
      throw new Error(data.error || `Request failed (${response.status}).`);
    }

    return data;
  }

  function setMessage(text, error = false) {
    const el = $("arcade-message");
    if (!el) return;

    el.textContent = text;
    el.className = error ? "message error" : "message";
  }

  function addStyles() {
    if ($("arcade-control-center-styles")) return;

    const style = document.createElement("style");
    style.id = "arcade-control-center-styles";
    style.textContent = `
      .arcade-control-picker {
        display:grid;
        gap:8px;
        margin:18px 0;
        padding:16px;
        border:1px solid var(--line,rgba(255,255,255,.12));
        background:#071012;
      }

      .arcade-control-picker label,
      .arcade-game-card label {
        font-size:12px;
        color:var(--muted,#9aa);
      }

      .arcade-control-picker select,
      .arcade-game-card input[type=number],
      .arcade-game-card textarea {
        width:100%;
        min-width:0;
        padding:11px;
        background:#071012;
        border:1px solid var(--line,rgba(255,255,255,.16));
        color:#fff;
        font:inherit;
        box-sizing:border-box;
      }

      .arcade-control-picker p,
      .arcade-game-card p {
        margin:0;
        color:var(--muted,#9aa);
        font-size:12px;
        line-height:1.6;
      }

      .arcade-game-card {
        margin-top:16px;
        padding:18px;
        border:1px solid var(--line,rgba(255,255,255,.12));
        background:#091316;
      }

      .arcade-game-card h3 {
        margin:0 0 8px;
      }

      .arcade-game-card[hidden],
      .arcade-section[hidden] {
        display:none!important;
      }

      .arcade-game-card .arcade-toggle {
        margin:14px 0;
      }

      .arcade-game-fields {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:12px;
        margin-top:14px;
      }

      .arcade-game-fields label {
        display:grid;
        gap:7px;
        min-width:0;
      }

      .arcade-game-card textarea {
        min-height:130px;
        resize:vertical;
        font:12px/1.5 ui-monospace,monospace;
      }

      .arcade-game-card .arcade-actions {
        display:flex;
        gap:10px;
        flex-wrap:wrap;
        margin-top:16px;
      }

      .arcade-game-card button {
        padding:10px 14px;
        cursor:pointer;
      }

      .arcade-control-note {
        padding:12px;
        margin-top:12px;
        border:1px solid rgba(220,170,90,.3);
        color:#e8c99b;
        font-size:12px;
        line-height:1.6;
      }

      @media(max-width:650px) {
        .arcade-game-fields {
          grid-template-columns:1fr;
        }
      }
    `;

    document.head.append(style);
  }

  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);

    Object.entries(attrs).forEach(([key, value]) => {
      if (key === "className") {
        node.className = value;
      } else if (["checked", "disabled", "hidden"].includes(key)) {
        node[key] = value;
      } else if (value !== undefined) {
        node.setAttribute(key, value);
      }
    });

    if (text) node.textContent = text;
    return node;
  }

  function field(parent, labelText, id, type = "number", value = "") {
    const label = el("label", {}, labelText);

    const input = type === "textarea"
      ? el("textarea", {id, spellcheck:"false"})
      : el("input", {
          id,
          type,
          min:type === "number" ? "0" : undefined,
          step:type === "number" ? "1" : undefined
        });

    input.value = value;
    label.append(input);
    parent.append(label);
  }

  function addGameCard(root, key, title) {
    const card = el("section", {
      className:"arcade-game-card",
      "data-arcade-control-section":key,
      hidden:true
    });

    card.append(el("h3", {}, `${title} Controls`));

    card.append(el("p", {},
      "Configure this game's availability, wager limits, payout cap, cooldown, rules, and odds."
    ));

    const toggle = el("label", {className:"arcade-toggle"});
    toggle.append(
      el("span", {}, `Enable ${title}`),
      el("input", {id:`acc-${key}-enabled`, type:"checkbox"})
    );

    card.append(toggle);

    const numbers = el("div", {className:"arcade-game-fields"});

    field(numbers, "Minimum wager", `acc-${key}-minimum`);
    field(numbers, "Maximum wager", `acc-${key}-maximum`);
    field(numbers, "Maximum payout", `acc-${key}-payout`);
    field(numbers, "Cooldown (seconds)", `acc-${key}-cooldown`);

    card.append(numbers);

    const json = el("div", {className:"arcade-game-fields"});

    field(json, "Game rules (JSON object)", `acc-${key}-rules`, "textarea", "{}");
    field(json, "Odds and probabilities (JSON object)", `acc-${key}-odds`, "textarea", "{}");

    card.append(json);

    card.append(el("div", {className:"arcade-control-note"},
      key === "crash"
        ? "Crash is permanently excluded from streaks. Streak multipliers and bonuses must never affect Crash payouts."
        : key === "higher_lower"
          ? "Higher or Lower is permanently excluded from streaks. It never creates, continues, or receives streak bonuses."
          : "These values are saved centrally. Gameplay must read and enforce each configured rule and probability."
    ));

    const actions = el("div", {className:"arcade-actions"});

    const save = el("button", {
      type:"button",
      className:"button primary"
    }, `Save ${title} Settings`);

    save.addEventListener("click", () => saveGame(key));

    const reset = el("button", {
      type:"button",
      className:"button"
    }, "Reset unsaved edits");

    reset.addEventListener("click", () => renderGame(key));

    actions.append(save, reset);
    card.append(actions);
    root.append(card);
  }

  function install() {
    const root = document.querySelector(
      '[data-dashboard-panel="arcade"] .panel'
    );

    if (!root || $("arcade-control-section-picker")) return;

    addStyles();

    const picker = el("div", {className:"arcade-control-picker"});

    picker.append(el("label", {
      for:"arcade-control-section-picker"
    }, "Choose one control section"));

    const select = el("select", {
      id:"arcade-control-section-picker",
      "aria-label":"Choose Arcade control section"
    });

    const options = [
      ["global","Global Controls"],
      ["availability","Game Availability"],
      ...GAMES,
      ["streaks","Streak Settings"],
      ["active","Active Streaks"],
      ["logs","Admin Activity"]
    ];

    options.forEach(([value, label]) => {
      select.append(el("option", {value}, label));
    });

    picker.append(select);

    picker.append(el("p", {},
      "Only the selected section is displayed, so you do not have to scroll through every game's settings."
    ));

    const status = root.querySelector(".arcade-status");

    if (status) {
      status.insertAdjacentElement("afterend", picker);
    } else {
      root.prepend(picker);
    }

    const sections = [
      ...root.querySelectorAll(":scope > .arcade-section")
    ];

    const byTitle = title => sections.find(
      section => section.querySelector("h3")?.textContent.trim() === title
    );

    [
      ["Global Controls","global"],
      ["Individual Games","availability"],
      ["Wager & Payout Limits","global"],
      ["Streak Settings","streaks"]
    ].forEach(([title, key]) => {
      const section = byTitle(title);
      if (section) section.dataset.arcadeControlSection = key;
    });

    sections.forEach(section => {
      const heading = section.querySelector("h3")?.textContent.trim();

      if (heading === "Active Streaks") {
        section.dataset.arcadeControlSection = "active";
      }

      if (heading === "Arcade Admin Activity") {
        section.dataset.arcadeControlSection = "logs";
      }
    });

    GAMES.forEach(([key, label]) => {
      addGameCard(root, key, label);
    });

    select.addEventListener("change", showSelected);
    showSelected();
  }

  function showSelected() {
    const selected = $("arcade-control-section-picker")?.value || "global";

    document.querySelectorAll("[data-arcade-control-section]").forEach(node => {
      node.hidden = node.dataset.arcadeControlSection !== selected;
    });
  }

  function parseObject(key, kind) {
    let value;

    try {
      value = JSON.parse(
        $(`acc-${key}-${kind}`).value.trim() || "{}"
      );
    } catch (_) {
      throw new Error(`${key} ${kind} must contain valid JSON.`);
    }

    if (!value || Array.isArray(value) || typeof value !== "object") {
      throw new Error(`${key} ${kind} must be a JSON object.`);
    }

    return value;
  }

  function renderGame(key) {
    const item = config?.game_settings?.[key] || {};

    $(`acc-${key}-enabled`).checked =
      item.enabled !== false && config?.games?.[key] !== false;

    $(`acc-${key}-minimum`).value =
      item.minimum_wager ?? config?.minimum_wager ?? 1;

    $(`acc-${key}-maximum`).value =
      item.maximum_wager ?? config?.maximum_wager ?? 1000000;

    $(`acc-${key}-payout`).value =
      item.maximum_payout ?? config?.maximum_payout ?? 2000000;

    $(`acc-${key}-cooldown`).value =
      item.cooldown_seconds ?? 0;

    $(`acc-${key}-rules`).value =
      JSON.stringify(item.rules || {}, null, 2);

    $(`acc-${key}-odds`).value =
      JSON.stringify(item.odds || {}, null, 2);
  }

  function readGame(key) {
    const integer = name => {
      const value = Number($(`acc-${key}-${name}`).value);

      if (
        !Number.isSafeInteger(value) ||
        value < 0 ||
        (name !== "cooldown" && value < 1)
      ) {
        throw new Error(`${key} ${name} must be a valid whole number.`);
      }

      return value;
    };

    const minimum = integer("minimum");
    const maximum = integer("maximum");
    const cooldown = integer("cooldown");

    if (minimum > maximum) {
      throw new Error(`${key}: minimum wager cannot exceed maximum wager.`);
    }

    if (cooldown > 86400) {
      throw new Error(`${key}: cooldown cannot exceed 86400 seconds.`);
    }

    return {
      enabled:$(`acc-${key}-enabled`).checked,
      minimum_wager:minimum,
      maximum_wager:maximum,
      maximum_payout:integer("payout"),
      cooldown_seconds:cooldown,
      rules:parseObject(key, "rules"),
      odds:parseObject(key, "odds")
    };
  }

  async function load() {
    const data = await api("/api/owner/arcade/config");
    config = data.config;

    GAMES.forEach(([key]) => renderGame(key));
  }

  async function saveGame(key) {
    const button = document.querySelector(
      `[data-arcade-control-section="${key}"] .arcade-actions button`
    );

    if (button) button.disabled = true;

    try {
      const game = readGame(key);
      const games = {...(config.games || {})};

      games[key] = game.enabled;

      const result = await api("/api/owner/arcade/config", {
        method:"PATCH",
        body:JSON.stringify({
          games,
          game_settings:{[key]:game},
          ...(
            key === "crash" || key === "higher_lower"
              ? {streak_games:{[key]:false}}
              : {}
          )
        })
      });

      config = result.config;

      GAMES.forEach(([name]) => renderGame(name));

      if (
        (key === "crash" && config.streak_games?.crash !== false) ||
        (key === "higher_lower" && config.streak_games?.higher_lower !== false)
      ) {
        throw new Error(
          `Safety check failed: ${key} must remain excluded from streaks.`
        );
      }

      setMessage(
        `${key[0].toUpperCase() + key.slice(1)} settings saved to the ONYX database.`
      );

    } catch (error) {
      setMessage(error.message, true);

    } finally {
      if (button) button.disabled = false;
    }
  }

  async function init() {
    install();

    try {
      await load();
    } catch (error) {
      setMessage(`Could not load game controls: ${error.message}`, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
