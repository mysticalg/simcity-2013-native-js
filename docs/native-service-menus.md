# Original service palettes

Version 0.2.70 retains the original root/category graph introduced in 0.2.66 and now runs original SCRUI building-service palettes, item cards, submenu buttons and paging controls. [Current interface coverage](native-city-ui.md). It does not establish full original interface or simulation parity.

## Recovered source

`tools/recover_native_menu_graph.py` reads the original packages without modifying the installation. `assets/ui/native-menus/source.json` records resource identities, source hashes, original membership/order, and unchanged PNG hashes. The runtime graph is `assets/ui/native-menus/catalog.json`.

- Root palette: `00b1b104:09a4ba02:57572dac`; 15 non-debug categories. Eleven debug categories are excluded.
- Nested groups: category property `0c2585b1`; item membership `0db9fc63`; per-parent order `0dc1e3e0`.
- Root icon states: property `0ab8c50c`. Original Game JavaScript `67771f5c:40464200:7ccc548c` selects normal index 0 and selected index 4 (falling back to 0). Original `icn_sci_*` PNGs are used directly.
- Category button layout: `67771f5c:0b074e5a:6c065610` (`CategoryButtonWithIcon2`). Its 38-pixel normal and 47-pixel selected controls use the original `Button_Palette_Rounded_*` images, rather than the unrelated `btn_hud_category_*` skin.

## Functional navigation and coverage

Parks uses the original Basic (§), Sports (§§), Nature (§§), Plaza (§§§), and Formal (§§§) categories. Mass Transit uses Buses, Streetcars, Trains, Boats, and Planes. Category choices retain their selection while switching services. Changing to an unavailable inventory clears the previous placement asset; it cannot silently place a building from another category. Zones closes an existing service palette. Escape and the close control cancel construction. The unavailable Disasters button stays disabled after city ownership/status refreshes.

The graph contains 23 categories and 93 entries. Original titles, thumbnails, and ordering are retained even when a building is not integrated; those cards are visibly unavailable. Currently five of the 49 original park root items are bound to bundled building assemblies: three Basic, one Sports, and one Nature. Plaza and Formal have no integrated placeable assemblies. Buses has three integrated items; the other transit categories retain their original unavailable entries.

Paths and the small fountain that belong to park building-editor palettes are no longer incorrectly promoted into top-level park construction. Eighteen editor palette contexts are retained as metadata. A functional original building editor, attachment slots, module placement, and editor-owner navigation still need implementation. This metadata alone does not enable them.

The full original HUD, advisers, budget/data-map panels, service simulation, unlock rules, all original buildings, and some original interaction/layout states remain unfinished. The existing city/save/sync controls remain available. This change does not modify city serialization or shared/offline command replay. Moving traffic and walking Sims remain separate unfinished work.

## Validation

The 750-test suite passes, including source image hashes, exact native category identities/order, editor-only exclusion, empty-inventory placement protection, and normal/selected artwork identity. Browser checks in a disposable local city verified Parks and transit submenu navigation, unavailable-card behavior, actual Medium Skate Park placement, save/reload persistence, Zones palette switching, cancellation, disabled Disasters, and the restored Residential/Commercial/Industrial colors. No browser errors were observed during these checks.
