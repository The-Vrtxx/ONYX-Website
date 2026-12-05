
(() => {
  "use strict";

  const API = "https://api.onyxdiscord.com";
  const $ = id => document.getElementById(id);

  const MAX_ITEMS = 100;
  const MAX_ARCHIVE = 100 * 1024 * 1024;
  const MAX_IMAGE = 5 * 1024 * 1024;

  const SIZES = {
    frame: [1100, 360],
    border: [1100, 360],
    effect: [1100, 360],
    background: [1100, 360],
    emblem: [256, 256],
    prestige_emblem: [256, 256],
    badge: [256, 256],
    achievement: [256, 256],
    event: [512, 512]
  };

  const RARITIES = [
    "Common",
    "Uncommon",
    "Rare",
    "Epic",
    "Legendary",
    "Mythic"
  ];

  const CURRENCY_MODES = [
    "credits",
    "tokens",
    "both",
    "free"
  ];

  let items = [];

  function status(message, error = false) {
    const node = $("bulk-import-status");

    if (node) {
      node.textContent = message;
      node.className = error ? "message error" : "message";
    }
  }

  async function api(path, options = {}) {
    const response = await fetch(API + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: Object.assign(
        { Accept: "application/json" },
        options.body
          ? { "Content-Type": "application/json" }
          : {}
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

  function normalize(raw, index) {
    if (
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw)
    ) {
      throw new Error(
        "Manifest item " + (index + 1) +
        " must be an object."
      );
    }

    const category = String(
      raw.category || ""
    ).toLowerCase().trim();

    const item_id = String(
      raw.item_id || ""
    ).toLowerCase().trim();

    const display_name = String(
      raw.display_name || ""
    ).trim();

    const categories = [
      "frame",
      "border",
      "effect",
      "background",
      "emblem",
      "prestige_emblem",
      "badge",
      "achievement",
      "event",
      "theme",
      "title"
    ];

    if (!categories.includes(category)) {
      throw new Error(
        "Unsupported category: " + category
      );
    }

    if (
      !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(item_id)
    ) {
      throw new Error(
        "Invalid item_id for " +
        (display_name || "item") + "."
      );
    }

    if (
      !display_name ||
      display_name.length > 80
    ) {
      throw new Error(
        item_id +
        " needs a display_name of 1–80 characters."
      );
    }

    const rarity = raw.rarity || "Common";

    if (!RARITIES.includes(rarity)) {
      throw new Error(
        "Invalid rarity for " + item_id + "."
      );
    }

    const price = Number(raw.price_credits ?? 0);

    if (
      !Number.isSafeInteger(price) ||
      price < 0 ||
      price > 2000000000
    ) {
      throw new Error(
        "Invalid price_credits for " + item_id + "."
      );
    }

    const currency_mode = String(
      raw.currency_mode || "credits"
    ).toLowerCase().trim();

    if (!CURRENCY_MODES.includes(currency_mode)) {
      throw new Error(
        "Invalid currency_mode for " + item_id + "."
      );
    }

    if (currency_mode === "free" && price !== 0) {
      throw new Error(
        "Free items must have a price of 0: " + item_id
      );
    }

    const metadata =
      raw.metadata &&
      typeof raw.metadata === "object" &&
      !Array.isArray(raw.metadata)
        ? { ...raw.metadata }
        : {};

    if (raw.seasonal_section) {
      metadata.seasonal_section =
        String(raw.seasonal_section);
    }

    return {
      category,
      item_id,
      display_name,
      description: String(raw.description || ""),
      rarity,
      price_credits: price,
      currency_mode,
      image: String(raw.image || ""),
      sort_order: Number.isFinite(Number(raw.sort_order))
        ? Number(raw.sort_order)
        : index,
      is_active: raw.is_active !== false,
      is_shop_item: raw.is_shop_item !== false,
      metadata
    };
  }

  function imageType(name) {
    const ext = (
      name.split(".").pop() || ""
    ).toLowerCase();

    return {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif"
    }[ext] || "";
  }

  async function validateImage(zip, item) {
    if (!item.image) {
      if (SIZES[item.category]) {
        throw new Error(
          item.item_id + " requires an image path."
        );
      }

      return {
        file: null,
        sizeLabel: "No image required"
      };
    }

    const entry = zip.file(item.image);

    if (!entry) {
      throw new Error(
        item.item_id +
        " references missing file: " +
        item.image
      );
    }

    const blob = await entry.async("blob");
    const type = imageType(item.image);

    if (!type) {
      throw new Error(
        item.item_id +
        " must use PNG, JPG, WEBP, or GIF."
      );
    }

    if (!blob.size || blob.size > MAX_IMAGE) {
      throw new Error(
        item.item_id +
        " image is empty or over 5 MB."
      );
    }

    const typedBlob = new Blob(
      [blob],
      { type }
    );

    const url = URL.createObjectURL(typedBlob);

    try {
      const dims = await new Promise(
        (resolve, reject) => {
          const img = new Image();

          img.onload = () => resolve([
            img.naturalWidth,
            img.naturalHeight
          ]);

          img.onerror = () => reject(
            new Error("Could not read " + item.image)
          );

          img.src = url;
        }
      );

      const expected = SIZES[item.category];

      if (
        expected &&
        (
          dims[0] !== expected[0] ||
          dims[1] !== expected[1]
        )
      ) {
        throw new Error(
          item.item_id +
          " is " + dims.join("×") +
          "; expected " + expected.join("×") + "."
        );
      }

      return {
        file: new File(
          [typedBlob],
          item.image.split("/").pop(),
          { type }
        ),
        sizeLabel: dims.join("×")
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function getPriceLabel(item) {
    switch (item.currency_mode) {
      case "free":
        return "FREE";

      case "tokens":
        return "PRESTIGE TOKENS";

      case "both":
        return (
          item.price_tokens.toLocaleString() +
          " TOKENS + " +
          item.price_credits.toLocaleString() +
          " CREDITS"
        );

      case "credits":
      default:
        return (
          item.price_credits.toLocaleString() +
          " Credits"
        );
    }
  }

  function renderPreview() {
    const host = $("bulk-import-preview");

    if (!host) return;

    host.replaceChildren();

    if (!items.length) {
      const p = document.createElement("p");

      p.textContent =
        "Choose a ZIP to preview its contents.";

      host.append(p);
      return;
    }

    const heading = document.createElement("p");

    heading.className = "asset-meta";

    heading.textContent =
      items.length +
      " assets validated. Review before importing.";

    host.append(heading);

    items.forEach(({ item, imageInfo }) => {
      const row = document.createElement("div");
      row.className = "team-row";

      const title = document.createElement("strong");
      title.textContent = item.display_name;

      const meta = document.createElement("small");

      meta.textContent =
        item.category +
        " · " + item.item_id +
        " · " + item.rarity +
        " · " + getPriceLabel(item) +
        " · " + imageInfo.sizeLabel;

      const details = document.createElement("div");

      details.append(title, meta);
      row.append(details);
      host.append(row);
    });
  }

  async function prepare(file) {
    items = [];
    renderPreview();

    $("bulk-import-run").disabled = true;

    if (!file) return;

    if (!window.JSZip) {
      throw new Error(
        "ZIP reader failed to load. Refresh and try again."
      );
    }

    if (file.size > MAX_ARCHIVE) {
      throw new Error(
        "ZIP must be 100 MB or smaller."
      );
    }

    status("Opening ZIP…");

    const zip = await window.JSZip.loadAsync(
      file,
      { checkCRC32: true }
    );

    const manifestFile = zip.file("manifest.json");

    if (!manifestFile) {
      throw new Error(
        "ZIP needs manifest.json at its root."
      );
    }

    const manifest = JSON.parse(
      await manifestFile.async("string")
    );

    if (
      !manifest ||
      !Array.isArray(manifest.items) ||
      !manifest.items.length ||
      manifest.items.length > MAX_ITEMS
    ) {
      throw new Error(
        "manifest.json needs an items array containing 1–100 items."
      );
    }

    const seen = new Set();
    const prepared = [];

    for (
      let i = 0;
      i < manifest.items.length;
      i++
    ) {
      const item = normalize(
        manifest.items[i],
        i
      );

      const key =
        item.category + ":" + item.item_id;

      if (seen.has(key)) {
        throw new Error(
          "Duplicate manifest item: " + key
        );
      }

      seen.add(key);

      status(
        "Validating " +
        (i + 1) +
        " of " +
        manifest.items.length +
        "…"
      );

      const imageInfo = await validateImage(
        zip,
        item
      );

      prepared.push({
        item,
        file: imageInfo.file,
        imageInfo
      });
    }

    items = prepared;

    renderPreview();

    $("bulk-import-run").disabled = false;

    status(
      "All assets validated. Nothing has been imported yet."
    );
  }

  async function uploadImage(assetId, file) {
    const form = new FormData();

    form.append("file", file);

    const response = await fetch(
      API +
      "/api/owner/assets/" +
      encodeURIComponent(assetId) +
      "/upload",
      {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json"
        },
        body: form
      }
    );

    let data = {};

    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(
        data.error || "Artwork upload failed."
      );
    }

    return data;
  }

  async function runImport() {
    if (!items.length) return;

    if (
      !confirm(
        "Import " +
        items.length +
        " assets? Matching catalog entries will be updated; member ownership will not be reset."
      )
    ) {
      return;
    }

    const button = $("bulk-import-run");
    const picker = $("bulk-import-file");

    button.disabled = true;
    picker.disabled = true;

    let created = 0;
    let updated = 0;
    let uploaded = 0;

    const failures = [];

    try {
      const current = await api(
        "/api/owner/assets"
      );

      const existing = new Map(
        (current.assets || []).map(a => [
          a.category + ":" + a.item_id,
          a
        ])
      );

      for (
        let i = 0;
        i < items.length;
        i++
      ) {
        const entry = items[i];
        const item = entry.item;

        const key =
          item.category + ":" + item.item_id;

        try {
          status(
            "Importing " +
            (i + 1) +
            " of " +
            items.length +
            ": " +
            item.display_name +
            "…"
          );

          let asset = existing.get(key);

          const payload = {
            category: item.category,
            item_id: item.item_id,
            display_name: item.display_name,
            description: item.description,
            price_tokens: 0,
            price_credits: item.price_credits,
            currency_mode: item.currency_mode,
            rarity: item.rarity,

            // Preserve existing artwork until replacement upload succeeds.
            image_url: asset ? undefined : null,

            sort_order: item.sort_order,
            is_active: item.is_active,
            is_shop_item: item.is_shop_item,
            metadata: item.metadata,
            change_note: "Bulk artwork import"
          };

          if (asset) {
            const update = { ...payload };

            // Existing item IDs are not changed during updates.
            delete update.item_id;

            const result = await api(
              "/api/owner/assets/" +
              encodeURIComponent(asset.asset_id),
              {
                method: "PATCH",
                body: JSON.stringify(update)
              }
            );

            asset = result.asset;
            updated++;
          } else {
            const result = await api(
              "/api/owner/assets",
              {
                method: "POST",
                body: JSON.stringify(payload)
              }
            );

            asset = result.asset;
            created++;
          }

          if (entry.file) {
            await uploadImage(
              asset.asset_id,
              entry.file
            );

            uploaded++;
          }
        } catch (error) {
          failures.push(
            item.display_name +
            ": " +
            error.message
          );
        }
      }

      $("refresh-assets")?.click();

      status(
        "Finished · " +
        created +
        " created · " +
        updated +
        " updated · " +
        uploaded +
        " images uploaded · " +
        failures.length +
        " failed." +
        (
          failures.length
            ? " " + failures.join(" | ")
            : ""
        ),
        failures.length > 0
      );
    } catch (error) {
      status(
        "Import stopped: " + error.message,
        true
      );
    } finally {
      button.disabled = false;
      picker.disabled = false;
    }
  }

  function downloadTemplate() {
    const manifest = {
      collection: "Christmas 2026",
      items: [
        {
          category: "frame",
          item_id: "christmas_candy_cane_frame",
          display_name: "Candy Cane Frame",
          rarity: "Uncommon",
          price_credits: 0,
          currency_mode: "free",
          image: "artwork/candy_cane_frame.png",
          seasonal_section: "christmas_2026"
        },
        {
          category: "title",
          item_id: "merry_and_bright",
          display_name: "Merry & Bright",
          rarity: "Common",
          price_credits: 0,
          currency_mode: "free",
          seasonal_section: "christmas_2026"
        }
      ]
    };

    const blob = new Blob(
      [JSON.stringify(manifest, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "onyx-asset-manifest-template.json";
    a.click();

    URL.revokeObjectURL(url);
  }

  document.addEventListener(
    "DOMContentLoaded",
    () => {
      if (!$("bulk-import-file")) return;

      $("bulk-import-file").addEventListener(
        "change",
        async e => {
          try {
            await prepare(
              e.target.files && e.target.files[0]
            );
          } catch (error) {
            items = [];

            $("bulk-import-run").disabled = true;

            renderPreview();
            status(error.message, true);
          }
        }
      );

      $("bulk-import-run").addEventListener(
        "click",
        runImport
      );

      $("bulk-import-template").addEventListener(
        "click",
        downloadTemplate
      );
    }
  );
})();
