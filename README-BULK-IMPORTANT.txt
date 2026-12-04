
ONYX BULK ASSET IMPORTER
========================

INSTALLATION
------------

1. Upload assets/owner-bulk-import.js to the website repository.
2. Add the bulk import panel HTML to owner/index.html.
3. Load JSZip and the importer script in owner/index.html.
4. Deploy the website.

OWNER/INDEX.HTML CHANGES
------------------------

Place the bulk import panel inside the Asset Library section,
below the asset toolbar and above the asset message.

Add these scripts near the bottom of owner/index.html,
after owner.js:

<script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>
<script src="../assets/owner-bulk-import.js?v=1"></script>

ZIP STRUCTURE
-------------

collection.zip
  manifest.json
  artwork/
    frostbite.png
    frozen_kingdom.png

The manifest.json file must be at the ZIP root.

MANIFEST
--------

Each item needs:
- category
- item_id
- display_name
- rarity
- price_credits

Optional fields:
- description
- image
- sort_order
- seasonal_section
- is_active
- is_shop_item
- metadata

All imported shop items use ONYX Credits.

IMAGE REQUIREMENTS
------------------

Frames, borders, effects, backgrounds: 1100 x 360
Emblems, prestige emblems, badges, achievements: 256 x 256
Event collectibles: 512 x 512

Themes and titles do not require images.

Supported image formats:
PNG, JPG, JPEG, WEBP, GIF

Maximum image size: 5 MB
Maximum ZIP size: 100 MB
Maximum items per import: 100

IMPORTANT
---------

- Requires an authenticated ONYX owner session.
- Existing assets are matched by category + item_id.
- Existing item IDs are not changed.
- Existing artwork is preserved until replacement upload succeeds.
- Member ownership is not intentionally reset.
- Seasonal section IDs must already exist in ONYX.
- Test with one item before importing a large collection.

Do not import the full Winterfall collection until we have
connected the panel and verified the API endpoints.
