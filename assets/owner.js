const API = "https://api.onyxdiscord.com";
const $ = id => document.getElementById(id);
const numberFormat = new Intl.NumberFormat("en-US");

let currentAssets = [];
let editingAssetId = null;
let selectedImageFile = null;
let previewObjectUrl = null;
let currentAssetImageUrl = null;

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    method: options.method || "GET",
    credentials: "include",
    headers: Object.assign(
      {"Accept": "application/json"},
      options.body ? {"Content-Type": "application/json"} : {},
      options.headers || {}
    ),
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

// MESSAGES

function setMessage(message, isError) {
  const el = $("team-message");
  if (!el) return;
  el.textContent = message || "";
  el.className = isError ? "message error" : "message";
}

function setAssetMessage(message, isError) {
  const el = $("asset-message");
  if (!el) return;
  el.textContent = message || "";
  el.className = isError ? "message error" : "message";
}

function setUploadMessage(message, isError = false) {
  const el = $("asset-upload-message");
  if (!el) return;
  el.textContent = message || "";
  el.className = isError ? "message error" : "message";
}

// CURRENCY HELPERS

function getCurrencyModeLabel(mode) {
  const labels = {
    credits: "ONYX Credits",
    tokens: "Prestige Tokens",
    both: "Credits + Tokens",
    free: "Free"
  };

  return labels[mode] || "Prestige Tokens";
}

function getAssetPriceLabel(asset) {
  const mode = asset.currency_mode || "tokens";
  const tokens = numberFormat.format(Number(asset.price_tokens || 0));
  const credits = numberFormat.format(Number(asset.price_credits || 0));

  if (mode === "credits") {
    return credits + " ONYX Credits";
  }

  if (mode === "both") {
    return tokens + " Prestige Tokens + " + credits + " ONYX Credits";
  }

  if (mode === "free") {
    return "Free";
  }

  return tokens + " Prestige Tokens";
}

// IMAGE HELPERS

function clearSelectedImage() {
  selectedImageFile = null;

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }

  const input = $("asset-image-file");
  if (input) input.value = "";

  const name = $("asset-selected-file");
  if (name) name.textContent = "No file selected.";

  setUploadMessage("");
}

function normalizeImageUrl(url) {
  if (!url) return null;

  if (url.startsWith("/")) {
    return API + url;
  }

  return url;
}

async function uploadAssetImage(assetId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    API + "/api/owner/assets/" +
    encodeURIComponent(assetId) +
    "/upload",
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Accept": "application/json"
      },
      body: formData
    }
  );

  let data = {};
  try {
    data = await response.json();
  } catch (_) {}

  if (!response.ok) {
    throw new Error(data.error || "Image upload failed.");
  }

  return data;
}

function handleImageSelection() {
  const input = $("asset-image-file");
  const file = input.files && input.files[0];

  if (!file) {
    clearSelectedImage();
    updateEditorPreview();
    return;
  }

  const allowedTypes = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif"
  ];

  if (!allowedTypes.includes(file.type)) {
    clearSelectedImage();
    setUploadMessage(
      "Unsupported file. Choose PNG, JPG, WEBP, or GIF.",
      true
    );
    updateEditorPreview();
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    clearSelectedImage();
    setUploadMessage(
      "That image is too large. The maximum size is 5 MB.",
      true
    );
    updateEditorPreview();
    return;
  }

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
  }

  selectedImageFile = file;
  previewObjectUrl = URL.createObjectURL(file);

  $("asset-selected-file").textContent =
    file.name + " · " +
    (file.size / 1024).toFixed(0) + " KB";

  setUploadMessage(
    "Image ready. Save the asset to upload this file.",
    false
  );

  updateEditorPreview();
}

// PREVIEW ENGINE

function previewAvailable() {
  return !!(
    window.ONYXPreview &&
    typeof window.ONYXPreview.renderAsset === "function"
  );
}

function renderAssetPreview(canvas, asset) {
  if (!canvas) return;

  if (!previewAvailable()) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#091316";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ff9999";
    ctx.font = "14px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
      "Preview engine unavailable",
      canvas.width / 2,
      canvas.height / 2
    );
    return;
  }

  try {
    const previewAsset = Object.assign({}, asset || {});

    previewAsset.image_url = normalizeImageUrl(
      previewAsset.image_url
    );

    window.ONYXPreview.renderAsset(canvas, previewAsset);
  } catch (error) {
    console.error("ONYX asset preview error:", error);
  }
}

function getEditorPreviewAsset() {
  let metadata = {};

  try {
    metadata = JSON.parse($("asset-metadata").value || "{}");

    if (
      !metadata ||
      Array.isArray(metadata) ||
      typeof metadata !== "object"
    ) {
      metadata = {};
    }
  } catch (_) {
    metadata = {};
  }

  return {
    category: $("asset-category").value,
    item_id: $("asset-item-id").value.trim(),
    display_name: $("asset-display-name").value.trim() || "ONYX Asset",
    description: $("asset-description").value.trim(),
    image_url:
      previewObjectUrl ||
      $("asset-image-url").value.trim() ||
      currentAssetImageUrl ||
      null,
    metadata
  };
}

function updateEditorPreview() {
  const canvas = $("asset-editor-preview-canvas");
  if (!canvas) return;
  renderAssetPreview(canvas, getEditorPreviewAsset());
}

// ACCOUNT

function avatarUrl(user) {
  if (!user.avatar) return "../assets/onyx-mark.png";

  return "https://cdn.discordapp.com/avatars/" +
    encodeURIComponent(user.id) + "/" +
    encodeURIComponent(user.avatar) + ".png?size=96";
}

// SYSTEM OVERVIEW

async function loadOverview() {
  const data = await api("/api/developer/overview");

  $("stat-servers").textContent =
    numberFormat.format(data.servers || 0);

  $("stat-members").textContent =
    numberFormat.format(data.members || 0);

  $("stat-commands").textContent =
    numberFormat.format(data.commands || 0);

  $("updated-at").textContent = data.updated_at
    ? "Last bot statistics sync: " +
      new Date(data.updated_at).toLocaleString()
    : "Waiting for the bot's first statistics sync.";
}

// DEVELOPER MANAGEMENT

function renderTeam(developers) {
  const list = $("team-list");
  list.replaceChildren();

  if (!developers.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No developers have been appointed yet.";
    list.append(empty);
    return;
  }

  developers.forEach(dev => {
    const row = document.createElement("div");
    row.className = "team-row";

    const details = document.createElement("div");

    const title = document.createElement("strong");
    title.textContent = "Discord user " + dev.user_id;

    const meta = document.createElement("small");
    meta.textContent = "Appointed by " + dev.appointed_by +
      (dev.appointed_at
        ? " · " + new Date(dev.appointed_at).toLocaleDateString()
        : "");

    details.append(title, meta);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Remove";

    remove.addEventListener("click", async () => {
      if (!window.confirm(
        "Remove ONYX developer access for " + dev.user_id + "?"
      )) return;

      remove.disabled = true;

      try {
        const result = await api("/api/developer/team/remove", {
          method: "POST",
          body: JSON.stringify({user_id: dev.user_id})
        });

        setMessage(result.message, false);
        await loadTeam();
      } catch (error) {
        setMessage(error.message, true);
        remove.disabled = false;
      }
    });

    row.append(details, remove);
    list.append(row);
  });
}

async function loadTeam() {
  const data = await api("/api/developer/team");
  renderTeam(data.developers || []);
}

// ASSET LIBRARY

function historyElementId(assetId) {
  return "history-" +
    assetId.replace(/[^a-z0-9_-]/gi, "-");
}

function renderAssets(assets) {
  const list = $("asset-list");
  list.replaceChildren();

  if (!assets.length) {
    const empty = document.createElement("div");
    empty.className = "asset-empty";
    empty.textContent =
      "No assets match these filters. Create an asset to start your library.";
    list.append(empty);
    return;
  }

  assets.forEach(asset => {
    const card = document.createElement("article");
    card.className = "asset-card";

    const top = document.createElement("div");
    top.className = "asset-card-top";

    const info = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = asset.display_name;

    const meta = document.createElement("div");
    meta.className = "asset-meta";
    meta.textContent =
      asset.category + " · " +
      asset.item_id + " · " +
      asset.rarity + " · " +
      getAssetPriceLabel(asset);

    const version = document.createElement("div");
    version.className = "asset-meta";
    version.style.fontWeight = "bold";
    version.style.color = "var(--teal)";
    version.textContent = "CURRENT VERSION: v" + asset.version;

    const status = document.createElement("div");
    status.className = "asset-meta";
    status.textContent =
      (asset.is_active ? "Active" : "Inactive") +
      " · " +
      (asset.is_shop_item ? "In shop" : "Not in shop") +
      " · " +
      getCurrencyModeLabel(asset.currency_mode || "tokens");

    info.append(title, meta, version, status);
    top.append(info);
    card.append(top);

    const previewBox = document.createElement("div");
    previewBox.className = "asset-preview";

    const previewCanvas = document.createElement("canvas");
    previewCanvas.width = 420;
    previewCanvas.height = 300;
    previewCanvas.setAttribute(
      "aria-label",
      "Preview of " + (asset.display_name || "ONYX asset")
    );

    previewBox.append(previewCanvas);
    card.append(previewBox);

    renderAssetPreview(previewCanvas, asset);

    if (asset.description) {
      const desc = document.createElement("p");
      desc.className = "asset-meta";
      desc.textContent = asset.description;
      card.append(desc);
    }

    const actions = document.createElement("div");
    actions.className = "asset-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit / Upgrade";
    edit.addEventListener("click", () => openAssetEditor(asset));

    const history = document.createElement("button");
    history.type = "button";
    history.textContent = "Version history";
    history.addEventListener("click", () =>
      loadAssetHistory(asset.asset_id)
    );

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteAsset(asset));

    actions.append(edit, history, remove);
    card.append(actions);

    const historyBox = document.createElement("div");
    historyBox.className = "asset-history";
    historyBox.id = historyElementId(asset.asset_id);

    card.append(historyBox);
    list.append(card);
  });
}

async function deleteAsset(asset) {
  
  const confirmed = window.confirm(
    "PERMANENTLY DELETE " + asset.display_name + "?\n\n" +
    "THIS CANNOT BE UNDONE.\n\n" +
    "This will permanently remove the asset from the catalog, delete all " +
    "uploaded images and version history, remove it from every user's " +
    "inventory, and unequip it from every affected profile card."
  );

  if (!confirmed) return;

  try {
    setAssetMessage("Deleting " + asset.display_name + "…", false);

    const result = await api(
      "/api/owner/assets/" + encodeURIComponent(asset.asset_id),
      {method: "DELETE"}
    );

    await loadAssets(false);
    setAssetMessage(result.message || "Asset deleted.", false);
  } catch (error) {
    setAssetMessage("DELETE FAILED: " + error.message, true);
  }
}

async function loadAssets(showMessage = true) {
  if (showMessage) {
    setAssetMessage("Loading assets…", false);
  }

  const category = $("asset-category-filter").value;
  const status = $("asset-status-filter").value;

  const params = new URLSearchParams();

  if (category) params.set("category", category);
  if (status === "active") params.set("active", "true");
  if (status === "inactive") params.set("active", "false");

  try {
    const data = await api(
      "/api/owner/assets" +
      (params.toString() ? "?" + params : "")
    );

    currentAssets = data.assets || [];
    renderAssets(currentAssets);

    if (showMessage) {
      setAssetMessage(
        numberFormat.format(data.count || 0) +
        " assets loaded.",
        false
      );
    }

    return true;
  } catch (error) {
    renderAssets([]);
    setAssetMessage(error.message, true);
    return false;
  }
}

// ASSET EDITOR

function resetAssetForm() {
  clearSelectedImage();
  $("asset-form").reset();

  $("asset-category").disabled = false;
  $("asset-item-id").disabled = false;

  $("asset-category").value = "frame";
  $("asset-price").value = "0";
  $("asset-price-credits").value = "0";
  $("asset-currency-mode").value = "tokens";
  $("asset-sort-order").value = "0";
  $("asset-metadata").value = "{}";

  $("asset-active").checked = true;
  $("asset-shop-item").checked = true;

  $("asset-change-note").value = "";
  $("asset-history").textContent = "";

  editingAssetId = null;
  currentAssetImageUrl = null;

  $("asset-editor-eyebrow").textContent = "NEW CATALOG ITEM";
  $("asset-editor-title").textContent = "Create asset";

  $("asset-editor-help").textContent =
    "Choose a category and item ID. The item ID becomes permanent after creation; you can change the category later.";

  $("save-asset").textContent = "Create asset";

  updateEditorPreview();
}

function openAssetEditor(asset) {
  resetAssetForm();

  if (asset) {
    editingAssetId = asset.asset_id;
    currentAssetImageUrl = asset.image_url || null;

    $("asset-category").value = asset.category;
    $("asset-item-id").value = asset.item_id;

    $("asset-category").disabled = false;
    $("asset-item-id").disabled = true;

    $("asset-display-name").value = asset.display_name || "";
    $("asset-description").value = asset.description || "";
    $("asset-price").value = asset.price_tokens || 0;
    $("asset-price-credits").value = asset.price_credits || 0;
    $("asset-currency-mode").value = asset.currency_mode || "tokens";
    $("asset-rarity").value = asset.rarity || "Common";
    $("asset-image-url").value =
      asset.image_url && !asset.image_url.startsWith("/api/assets/media/")
        ? asset.image_url
        : "";

    $("asset-sort-order").value = asset.sort_order || 0;

    $("asset-active").checked = !!asset.is_active;
    $("asset-shop-item").checked = !!asset.is_shop_item;

    $("asset-metadata").value =
      JSON.stringify(asset.metadata || {}, null, 2);

    $("asset-editor-eyebrow").textContent =
      "EDITING " + asset.asset_id.toUpperCase();

    $("asset-editor-title").textContent = "Edit / Upgrade asset";

    $("asset-editor-help").textContent =
      "The permanent asset ID is locked. You can change the category; existing ownership will move with the asset.";

    $("save-asset").textContent = "Save changes";
  }

  $("asset-editor").hidden = false;
  updateEditorPreview();

  $("asset-editor").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// BULK IMPORT: EXISTING PRESTIGE EMBLEMS FROM THE BOT REPOSITORY

const EXISTING_PRESTIGE_EMBLEMS = [
  ...Array.from({length: 11}, (_, level) => ({
    item_id: "prestige_" + level,
    display_name: "Prestige " + level,
    filename: "prestige_" + level + ".PNG",
    sort_order: level,
    level
  })),
  {
    item_id: "prestige_master",
    display_name: "Prestige Master",
    filename: "prestige_master.PNG",
    sort_order: 11,
    level: "master"
  }
];

async function importExistingPrestigeEmblems() {
  const button = $("import-prestige-emblems");
  if (!button) return;

  if (!window.confirm(
    "Import the 12 existing prestige emblem images from ONYX-Bot? Existing catalog entries with artwork will be skipped."
  )) return;

  button.disabled = true;
  let imported = 0;
  let skipped = 0;
  const failed = [];

  try {
    setAssetMessage("Checking the Prestige Emblem catalog…", false);

    const existingData = await api(
      "/api/owner/assets?category=prestige_emblem"
    );

    const existingByItemId = new Map(
      (existingData.assets || []).map(asset => [asset.item_id, asset])
    );

    for (const emblem of EXISTING_PRESTIGE_EMBLEMS) {
      try {
        let asset = existingByItemId.get(emblem.item_id);

        if (asset && asset.image_url) {
          skipped++;
          continue;
        }

        if (!asset) {
          setAssetMessage(
            "Creating catalog entry: " + emblem.display_name + "…",
            false
          );

          const created = await api("/api/owner/assets", {
            method: "POST",
            body: JSON.stringify({
              category: "prestige_emblem",
              item_id: emblem.item_id,
              display_name: emblem.display_name,
              description: "Official ONYX " + emblem.display_name + " emblem.",
              price_tokens: 0,
              price_credits: 0,
              currency_mode: "tokens",
              rarity: "Common",
              image_url: null,
              sort_order: emblem.sort_order,
              is_active: true,
              is_shop_item: false,
              metadata: {
                prestige_level: emblem.level,
                source: "ONYX-Bot/assets/onyx_prestige"
              }
            })
          });

          asset = created.asset;
          existingByItemId.set(emblem.item_id, asset);
        }

        setAssetMessage(
          "Importing artwork: " + emblem.display_name + "…",
          false
        );

        const imageUrl =
          "https://raw.githubusercontent.com/The-Vrtxx/ONYX-Bot/main/assets/onyx_prestige/" +
          encodeURIComponent(emblem.filename);

        const imageResponse = await fetch(imageUrl);

        if (!imageResponse.ok) {
          throw new Error("GitHub image download failed (" + imageResponse.status + ").");
        }

        const blob = await imageResponse.blob();

        if (!blob.size || blob.size > 5 * 1024 * 1024) {
          throw new Error("Image is empty or exceeds the 5 MB upload limit.");
        }

        const file = new File(
          [blob],
          emblem.filename,
          {type: blob.type || "image/png"}
        );

        const uploaded = await uploadAssetImage(asset.asset_id, file);
        existingByItemId.set(emblem.item_id, uploaded.asset);
        imported++;

      } catch (error) {
        failed.push(emblem.display_name + ": " + error.message);
      }
    }

    await loadAssets(false);

    const summary =
      "Prestige emblem import finished: " +
      imported + " artwork files imported, " +
      skipped + " already-existing entries skipped, " +
      failed.length + " failed.";

    setAssetMessage(
      failed.length ? summary + " " + failed.join(" | ") : summary,
      failed.length > 0
    );

  } catch (error) {
    setAssetMessage("Prestige emblem import failed: " + error.message, true);
  } finally {
    button.disabled = false;
  }
}

// VERSION HISTORY

async function loadAssetHistory(assetId) {
  const box = $(historyElementId(assetId));
  if (!box) return;

  box.textContent = "Loading version history…";

  try {
    const data = await api(
      "/api/owner/assets/" +
      encodeURIComponent(assetId) +
      "/versions"
    );

    box.replaceChildren();

    const heading = document.createElement("strong");
    heading.textContent = "SAVED VERSION HISTORY";
    box.append(heading);

    const versions = data.versions || [];

    versions.forEach(version => {
      const line = document.createElement("div");

      line.style.padding = "9px 0";
      line.style.borderBottom = "1px solid var(--line)";

      line.textContent =
        "VERSION " + version.version +
        " · " + version.display_name +
        " · " + (version.change_note || "Updated") +
        " · " +
        (version.created_at
          ? new Date(version.created_at).toLocaleString()
          : "Date unavailable") +
        " · By " + (version.changed_by || "Unknown");

      box.append(line);
    });

    if (!versions.length) {
      const empty = document.createElement("div");
      empty.textContent = "No saved versions found.";
      box.append(empty);
    }

    return versions;
  } catch (error) {
    box.textContent =
      "Could not load version history: " + error.message;
    throw error;
  }
}

// SAVE ASSET

async function saveAsset(event) {
  event.preventDefault();

  let metadata;

  try {
    metadata = JSON.parse($("asset-metadata").value || "{}");

    if (
      !metadata ||
      Array.isArray(metadata) ||
      typeof metadata !== "object"
    ) {
      throw new Error("Metadata must be a JSON object.");
    }
  } catch (error) {
    setAssetMessage("Metadata error: " + error.message, true);
    return;
  }

  const tokenPrice = Number($("asset-price").value);
  const creditPrice = Number($("asset-price-credits").value);
  const currencyMode = $("asset-currency-mode").value;

  if (
    !Number.isSafeInteger(tokenPrice) ||
    tokenPrice < 0 ||
    tokenPrice > 2000000000
  ) {
    setAssetMessage("Prestige Token price must be a whole number from 0 to 2 billion.", true);
    return;
  }

  if (
    !Number.isSafeInteger(creditPrice) ||
    creditPrice < 0 ||
    creditPrice > 2000000000
  ) {
    setAssetMessage("ONYX Credit price must be a whole number from 0 to 2 billion.", true);
    return;
  }

  if (!["credits", "tokens", "both", "free"].includes(currencyMode)) {
    setAssetMessage("Choose a valid currency mode.", true);
    return;
  }

  const payload = {
    category: $("asset-category").value,
    item_id: $("asset-item-id").value.trim(),
    display_name: $("asset-display-name").value.trim(),
    description: $("asset-description").value.trim(),
    price_tokens: tokenPrice,
    price_credits: creditPrice,
    currency_mode: currencyMode,
    rarity: $("asset-rarity").value,

    // Preserve the existing stored image when no replacement is entered.
    image_url:
      $("asset-image-url").value.trim() ||
      (editingAssetId ? undefined : null),

    sort_order: Number($("asset-sort-order").value),
    is_active: $("asset-active").checked,
    is_shop_item: $("asset-shop-item").checked,
    metadata,
    change_note: $("asset-change-note").value.trim()
  };

  const wasEditing = Boolean(editingAssetId);
  const fileToUpload = selectedImageFile;
  const button = $("save-asset");

  button.disabled = true;

  setAssetMessage(
    wasEditing ? "Saving asset changes…" : "Creating asset…",
    false
  );

  try {
    let result;

    if (editingAssetId) {
      const update = Object.assign({}, payload);
      delete update.item_id;

      result = await api(
        "/api/owner/assets/" + encodeURIComponent(editingAssetId),
        {
          method: "PATCH",
          body: JSON.stringify(update)
        }
      );
    } else {
      result = await api("/api/owner/assets", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    }

    let savedAsset = result.asset;
    const savedAssetId = savedAsset.asset_id;

    // Prevent duplicate creation if the first image upload fails.
    if (!wasEditing) {
      editingAssetId = savedAssetId;
      $("asset-category").disabled = true;
      $("asset-item-id").disabled = true;
      $("asset-editor-eyebrow").textContent =
        "EDITING " + savedAssetId.toUpperCase();
      $("asset-editor-title").textContent = "Edit / Upgrade asset";
      $("asset-editor-help").textContent =
        "The permanent asset ID is locked. You can change the category; existing ownership will move with the asset.";
      $("save-asset").textContent = "Save changes";
    }

    if (fileToUpload) {
      setAssetMessage("Uploading image to ONYX storage…", false);
      setUploadMessage("Uploading " + fileToUpload.name + "…");

      const uploadResult = await uploadAssetImage(
        savedAssetId,
        fileToUpload
      );

      savedAsset = uploadResult.asset;
      currentAssetImageUrl = savedAsset.image_url || currentAssetImageUrl;
    } else {
      currentAssetImageUrl = savedAsset.image_url || currentAssetImageUrl;
    }

    const savedVersion = savedAsset.version;

    $("asset-editor").hidden = true;
    resetAssetForm();

    const refreshed = await loadAssets(false);

    if (!refreshed) {
      throw new Error(
        "The save succeeded, but the asset list could not refresh."
      );
    }

    setAssetMessage(
      "SUCCESS! " + savedAsset.display_name +
      " was saved as VERSION " + savedVersion +
      (fileToUpload ? " with its new image." : "."),
      false
    );

    await loadAssetHistory(savedAssetId);

    const historyBox = $(historyElementId(savedAssetId));

    if (historyBox) {
      historyBox.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }

  } catch (error) {
    setAssetMessage(
      "SAVE FAILED: " + error.message,
      true
    );

    if (fileToUpload) {
      setUploadMessage(
        "The image may not have uploaded. Your asset is saved; you can retry by selecting the image again and saving.",
        true
      );
    }
  } finally {
    button.disabled = false;
  }
}

// PORTAL STARTUP

async function startPortal() {
  try {
    const user = await api("/api/me");

    $("account").hidden = false;
    $("username").textContent = user.username || "Discord user";
    $("avatar").src = avatarUrl(user);

    const access = await api("/api/developer/access");

    $("login-panel").hidden = true;

    if (!access.authorized) {
      $("denied-panel").hidden = false;
      return;
    }

    $("portal").hidden = false;

    const isOwner = access.role === "owner";

    $("role-label").textContent = isOwner
      ? "ONYX Owner"
      : "ONYX Developer";

    // Owner-only sections are hidden completely from appointed developers.
    const ownerOnlyViews = new Set([
      "leveling",
      "team",
      "assets",
      "settings",
      "cogs",
      "arcade",
      "watchdog",
      "reset"
    ]);

    document.querySelectorAll("[data-dashboard-view]").forEach(button => {
      const view = button.dataset.dashboardView;
      button.hidden = !isOwner && ownerOnlyViews.has(view);
    });

    // Only the overview is visible when the dashboard first opens.
    document.querySelectorAll("[data-dashboard-panel]").forEach(panel => {
      panel.hidden = panel.dataset.dashboardPanel !== "overview";
    });

    document.querySelectorAll("[data-dashboard-view]").forEach(button => {
      button.setAttribute(
        "aria-current",
        button.dataset.dashboardView === "overview" ? "page" : "false"
      );
    });

    await loadOverview();

    if (isOwner) {
      $("team-panel").hidden = false;
      $("asset-library-panel").hidden = false;

      await Promise.all([
        loadTeam(),
        loadAssets()
      ]);
    } else {
      $("developer-panel").hidden = false;
    }

  } catch (error) {
    if (error.message === "Sign in with Discord first.") return;

    if (
      error.message.indexOf(
        "not on the ONYX development team"
      ) !== -1
    ) {
      $("login-panel").hidden = true;
      $("denied-panel").hidden = false;
      return;
    }

    console.error("ONYX control center:", error);

    const login = $("login-panel");
    login.hidden = false;

    const message = document.createElement("p");
    message.className = "message error";
    message.textContent = error.message;
    login.append(message);
  }
}

// EVENT LISTENERS

$("add-form").addEventListener("submit", async event => {
  event.preventDefault();

  const input = $("new-user-id");
  const userId = input.value.trim();

  setMessage("", false);

  try {
    const result = await api("/api/developer/team/add", {
      method: "POST",
      body: JSON.stringify({user_id: userId})
    });

    input.value = "";
    setMessage(result.message, false);
    await loadTeam();

  } catch (error) {
    setMessage(error.message, true);
  }
});

$("asset-form").addEventListener("submit", saveAsset);

$("new-asset-button").addEventListener("click", () => {
  resetAssetForm();
  openAssetEditor(null);
});

$("cancel-asset-edit").addEventListener("click", () => {
  $("asset-editor").hidden = true;
  resetAssetForm();
});

$("refresh-assets").addEventListener("click", () => loadAssets());
$("import-prestige-emblems").addEventListener("click", importExistingPrestigeEmblems);

$("asset-category-filter").addEventListener("change", () => loadAssets());
$("asset-status-filter").addEventListener("change", () => loadAssets());

$("asset-image-file").addEventListener(
  "change",
  handleImageSelection
);

// Live preview updates

[
  "asset-category",
  "asset-item-id",
  "asset-display-name",
  "asset-description",
  "asset-image-url",
  "asset-metadata"
].forEach(id => {
  const field = $(id);

  field.addEventListener("input", updateEditorPreview);
  field.addEventListener("change", updateEditorPreview);
});

// LOGOUT

async function logout() {
  try {
    await api("/auth/logout", {
      method: "POST",
      body: "{}"
    });
  } catch (_) {}

  window.location.href = "/owner/";
}

$("logout").addEventListener("click", logout);
$("denied-logout").addEventListener("click", logout);

// START

startPortal();
