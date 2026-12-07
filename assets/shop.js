
const API = "https://api.onyxdiscord.com";

let catalog = [];
let currentFilter = "all";
let currentUser = null;

const $ = id => document.getElementById(id);

const CATEGORY_NAMES = {
  frame: "Frames",
  border: "Frames",
  theme: "Themes",
  background: "Backgrounds",
  emblem: "Emblems",
  effect: "Effects",
  badge: "Badges",
  title: "Titles",
  event: "Seasonal Collectibles"
};

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  let data = {};

  try {
    data = await response.json();
  } catch {}

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function showMessage(text, error = false) {
  const message = $("message");

  if (!message) return;

  message.textContent = text;
  message.style.color = error ? "#ff9999" : "var(--teal)";
}

// CURRENCY DISPLAY

function formatCurrency(amount) {
  return Number(amount || 0).toLocaleString();
}

function getCurrencyMode(item) {
  const mode = String(item.currency_mode || "tokens").toLowerCase();

  return ["tokens", "credits", "both", "free"].includes(mode)
    ? mode
    : "tokens";
}

function getItemPriceLabel(item) {
  const mode = getCurrencyMode(item);
  const tokens = formatCurrency(item.price_tokens ?? item.cost ?? 0);
  const credits = formatCurrency(item.price_credits || 0);

  switch (mode) {
    case "credits":
      return `${credits} ONYX CREDITS`;

    case "both":
      return `${tokens} PRESTIGE TOKENS + ${credits} ONYX CREDITS`;

    case "free":
      return "FREE";

    case "tokens":
    default:
      return `${tokens} PRESTIGE TOKENS`;
  }
}

function getPurchaseConfirmation(item, action) {
  const mode = getCurrencyMode(item);
  const tokens = formatCurrency(item.price_tokens ?? item.cost ?? 0);
  const credits = formatCurrency(item.price_credits || 0);

  if (mode === "free") {
    return `${action} ${item.name} for free?`;
  }

  if (mode === "credits") {
    return `${action} ${item.name} for ${credits} ONYX Credits?`;
  }

  if (mode === "both") {
    return `${action} ${item.name} for ${tokens} Prestige Tokens AND ${credits} ONYX Credits?`;
  }

  return `${action} ${item.name} for ${tokens} Prestige Tokens?`;
}

function updateCurrencyBalances(data) {
  const tokenElement = $("tokens");

  if (tokenElement) {
    tokenElement.textContent = formatCurrency(data.tokens);
  }

  let creditElement = $("credits");

  if (!creditElement) {
    const balance = $("shop-content")?.querySelector(".balance");

    if (balance) {
      const creditWrap = document.createElement("div");
      creditWrap.className = "currency-balance";
      creditWrap.id = "credits-balance";

      const label = document.createElement("span");
      label.textContent = "ONYX CREDITS";

      creditElement = document.createElement("strong");
      creditElement.id = "credits";
      creditElement.textContent = "0";

      creditWrap.append(label, creditElement);
      balance.append(creditWrap);
    }
  }

  if (creditElement) {
    creditElement.textContent = formatCurrency(data.credits);
  }
}

// COSMETIC PREVIEW

function renderShopPreview(canvas, item) {
  const preview = window.ONYXPreview;

  if (!preview || typeof preview.renderAsset !== "function") {
    const ctx = canvas.getContext("2d");

    canvas.width = 420;
    canvas.height = 120;

    ctx.fillStyle = "#091316";
    ctx.fillRect(0, 0, 420, 120);

    ctx.fillStyle = "#ff9999";
    ctx.font = "14px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Preview unavailable", 210, 65);

    return;
  }

  try {
    preview.renderAsset(canvas, {
      category: item.category,
      item_id: item.id,
      display_name: item.name,
      image_url: item.image_url || null,
      metadata: item.metadata || {}
    });

  } catch (error) {
    console.error("ONYX shop preview error:", error);

    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#091316";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#ff9999";
    ctx.font = "14px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
      "Preview error",
      canvas.width / 2,
      canvas.height / 2
    );
  }
}

// ITEM CARD

function createItemCard(item) {
  const card = document.createElement("article");
  card.className = "shop-item";

  const category = document.createElement("div");
  category.className = "category";
  category.textContent =
    CATEGORY_NAMES[item.category] || item.category;

  const title = document.createElement("h2");
  title.textContent = item.name || "ONYX Cosmetic";

  const previewBox = document.createElement("div");
  previewBox.className = "shop-item-preview";

  const previewCanvas = document.createElement("canvas");

  previewCanvas.width = 420;
  previewCanvas.height = 300;

  previewCanvas.setAttribute(
    "aria-label",
    "Preview of " + (item.name || "ONYX cosmetic")
  );

  previewBox.append(previewCanvas);
  renderShopPreview(previewCanvas, item);

  const description = document.createElement("p");
  description.textContent = item.description || "";

  const meta = document.createElement("div");
  meta.className = "shop-meta";

  const cost = document.createElement("span");
  cost.className = "shop-price";
  cost.textContent = getItemPriceLabel(item);

  const rarity = document.createElement("span");
  rarity.textContent = item.rarity || "Common";

  meta.append(cost, rarity);

  const button = document.createElement("button");

  const isCollectible =
    item.collectible === true ||
    item.category === "event";

  if (isCollectible) {
    if (item.owned) {
      button.textContent = "Collected";
      button.disabled = true;
    } else {
      button.className = "buy";
      button.textContent = "Collect";

      button.addEventListener("click", () => {
        buyItem(item.category, item.id);
      });
    }

  } else if (item.owned) {
    button.textContent = item.equipped ? "Equipped" : "Equip";
    button.disabled = !!item.equipped;

    if (!item.equipped) {
      button.addEventListener("click", () => {
        equipItem(item.category, item.id);
      });
    }

  } else {
    button.className = "buy";
    button.textContent = "Unlock";

    button.addEventListener("click", () => {
      buyItem(item.category, item.id);
    });
  }

  card.append(
    category,
    title,
    previewBox,
    description,
    meta,
    button
  );

  return card;
}

// SHOP FILTERING

function updateFilterButtons() {
  const filters = $("filters");

  if (!filters) return;

  filters.querySelectorAll("button[data-filter]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === currentFilter
    );
  });
}

function renderShop() {
  const owned = catalog.filter(item => item.owned);

  $("owned-count").textContent = owned.length;

  const filtered = catalog.filter(item => {
    if (currentFilter === "all") return true;
    if (currentFilter === "owned") return item.owned;

    const section = item.section || item.category;

    return section === currentFilter;
  });

  const grid = $("shop-grid");

  grid.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";

    empty.textContent = currentFilter === "owned"
      ? "You haven't collected any shop items yet."
      : "No items in this category yet.";

    grid.append(empty);
    return;
  }

  filtered.forEach(item => {
    grid.append(createItemCard(item));
  });
}

// REFRESH SHOP

async function refreshShop() {
  const data = await api("/api/shop");

  catalog = Array.isArray(data.items)
    ? data.items
    : [];

  updateCurrencyBalances(data);

  renderShop();
}

// PURCHASE

async function buyItem(category, item_id) {
  const item = catalog.find(entry =>
    entry.category === category &&
    entry.id === item_id
  );

  if (!item) {
    showMessage("That shop item could not be found.", true);
    return;
  }

  const action = item.collectible || category === "event"
    ? "Collect"
    : "Unlock";

  if (!confirm(getPurchaseConfirmation(item, action))) {
    return;
  }

  showMessage("Processing purchase...");

  try {
    const result = await api("/api/shop/buy", {
      method: "POST",
      body: JSON.stringify({
        category,
        item_id
      })
    });

    showMessage(result.message || "Purchase complete.");

    await refreshShop();

  } catch (error) {
    showMessage(error.message, true);
  }
}

// EQUIP

async function equipItem(category, item_id) {
  if (category === "event" || category === "achievement") {
    showMessage(
      "This item is collectible and cannot be equipped.",
      true
    );
    return;
  }

  showMessage("Updating your profile...");

  try {
    await api("/api/equip", {
      method: "POST",
      body: JSON.stringify({
        category,
        item_id
      })
    });

    showMessage("Cosmetic equipped.");

    await refreshShop();

  } catch (error) {
    showMessage(error.message, true);
  }
}

// STARTUP

async function startShop() {
  try {
    const user = await api("/api/me");

    currentUser = user;

    $("login-panel").hidden = true;
    $("shop-content").hidden = false;
    $("account").hidden = false;

    $("username").textContent =
      user.username || "Discord User";

    if (user.avatar) {
      $("avatar").src =
        "https://cdn.discordapp.com/avatars/" +
        encodeURIComponent(user.id) + "/" +
        encodeURIComponent(user.avatar) +
        ".png?size=96";
    } else {
      $("avatar").src = "../assets/onyx-mark.png";
    }

    await refreshShop();

  } catch (error) {
    console.error("ONYX shop startup error:", error);

    $("login-panel").hidden = false;
    $("shop-content").hidden = true;
    $("account").hidden = true;
  }
}

// FILTER BUTTONS

$("filters").addEventListener("click", event => {
  const button = event.target.closest("button[data-filter]");

  if (!button) return;

  currentFilter = button.dataset.filter;

  updateFilterButtons();
  renderShop();
});

// LOGOUT

$("logout").addEventListener("click", async () => {
  try {
    await api("/auth/logout", {
      method: "POST",
      body: "{}"
    });
  } catch {}

  location.reload();
});

startShop();
