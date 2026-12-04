# City reset and construction tools (0.2.35)

## Start an owned city over

Use **Reset city** in an owned city, or **Reset my city** beside the selected owned site on the region screen. The latter does not require loading the city save and can recover malformed saves. The confirmation defaults to **Keep city**. Confirming permanently removes saved player lots, city roads, simulation progress and any unsaved draft. Original site terrain, entrance roads, starting clock/funds and default city state are restored; ownership and other cities stay unchanged. This explicit operation writes immediately to SQLite.

The server uses the current authenticated guest owner, a revision check and an idempotent request ID. The reset creates the original site afresh without parsing the previous save. A stale tab cannot overwrite the reset with an old save. A response-loss retry uses the same ID. No reset occurs on dialog open, cancel, Escape or default controller A. Guest ownership still depends on the existing browser session cookie; this does not provide account-based recovery after losing that cookie.

Controller L3 opens reset inside an owned city; Y opens reset for the selected owned region site. Left/right chooses Keep or Reset, A activates the focused button, and B cancels. Confirmation controls stay disabled while the request is running. These mappings have browser software checks, not physical controller verification.

## Auto-demolish

Construction tools expose an optional **Auto-demolish** checkbox, off by default and remembered in this browser. R3 toggles it while constructing. A valid placement highlights cleared footprints or entire player road segments in red and states their counts. New roads clear intersecting lots but retain crossing roads as junctions. Buildings, parks, utilities and zones can replace overlapping lots and player road segments. Regional entrance roads are protected. A building still needs a remaining adjacent road after clearance.

Placement and clearance run as one operation, using the same read-only plan for preview and commit. Affordability, water, boundary, asset and remaining-road checks run before deleting property. Demolition gives no refund; the normal construction price applies. Existing detached modules/visual attachments disappear with their parent lot. Road removal clears the whole selected source segment, rather than trimming it into new pieces. Segmented road surgery and original native automatic-demolition policies remain unfinished.

Construction uses oriented original lot rectangles and finite road footprints. This avoids clearing an unrelated lot merely near the end of a long road or inside an empty corner of a rotated footprint. Clearance commands replay on the server only through explicit Save or optional five-minute autosave. Flags are validated as booleans; a failed multi-command save rolls back, and repeating a successful batch does not charge again.

## Road alignment and snapping

New building placements align to the nearest road direction and face the appropriate side. Civic R and controller triggers add quarter turns relative to that direction; the preview uses the same placement as the saved command. Buildings snap to an 8-metre grid in that road's local frame. Residential, commercial and industrial parcels retain their existing source-width spacing and road setback. Road-drawing endpoints retain their world-grid/road-edge assistance.

A bounded 192-by-192-metre grid follows the construction pointer, with 8-metre terrain-draped lines. It rotates with the nearby road for buildings and uses the world frame for road drawing. **G**, or the **Snapping grid** checkbox, toggles guides. The grid uses one reused line buffer and one extra draw call only while shown; it updates when the snapped centre or road frame changes. Inspect, region view and modal dialogs hide it. This is a browser placement aid, not a claim to reproduce the original native road-guide algorithm, native grading or all curved-road offsets.

Legacy commands without the alignment flag keep their previous absolute rotation behavior. Existing buildings are not moved or rotated on reload. Original models, footprints, textures and sound effects are retained.

## Verification

Automated tests cover recovery from invalid JSON, owner/origin/revision protection, idempotence, unchanged neighboring claims, rollback, failed-placement preservation, exact replacement charges, rotated/finite footprint clearance, oblique frame snapping, original lot spacing, bounded/draped guides and preview/commit agreement. Actual mouse flows build and replace a utility, place an aligned original civic asset beside an angled road, save once, cancel and confirm owner resets in both city and region screens, then reload with the claim retained. Hosted verification uses a fresh read-only visitor draft; it does not reset or build in anyone's public city.

## Tool-panel placement controls (0.2.49)

Power, water and civic placement now expose counterclockwise/clockwise quarter-turn buttons and Reset. The displayed angle is the additional rotation relative to the existing nearby-road alignment. GUI buttons, keyboard Q/E for utilities, R for civic plops, controller X for utilities and civic triggers all update the same rotation state; moving back to the map shows the selected footprint/model preview. Choosing or rotating a tool changes no city data until placement. Unsupported tools do not accumulate hidden placement rotations.

Civic inventory has Previous/Next buttons alongside its grouped selector and original thumbnail. These use the same selection/loading path as Q/E and controller X. Original Ctrl+R/C/I zoning shortcuts are discoverable in toolbar tooltips, accessibility shortcut metadata and Help. Controls are hidden for read-only site previews, and the scrollable tool panel keeps them reachable on small screens. This is native browser GUI wiring for existing building actions, not a claim that unfinished transport, original zoning or node construction has become playable.

## Service categories and density access (0.2.50)

The civic tool now separates Government, Health, Fire, Police, Education, Mass Transit and Parks. Select a category, then a recovered building. Previous/Next stays within that category; the last selection is retained for each category during the session. Category buttons, [ / ] and civic D-pad left/right move between categories. Q/E and controller X change buildings; triggers still rotate. Single-building categories disable Previous/Next. Original service shortcuts are Shift+G/H/F/C/E/T/U respectively. Form controls keep their normal text/select keyboard handling.

Categories classify the recovered localized menu identities using the [official manual](https://eaassets-a.akamaihd.net/eahelp/manuals/simcity-manuals_PC.pdf). Their original category container graph has not been recovered. Fourteen selectable civic/park assets remain available; the category changes do not implement missing service dispatch, visitors or progression. No new unsupported inventory is advertised.

The zoning panel offers Low, Medium and High **road** choices and Upgrade existing roads. The three choices open the actual road tool with that street type selected; the upgrade button opens the existing point-and-click road upgrade preview. These buttons do not modify property or save. Density capacity is also displayed in the road selector. Inspecting an RCI building continues to show its density progress and blocking reason, now with an upgrade-tool shortcut when its road capacity is below high density.

This follows the edition's road-dependent density rule. It does not introduce separate low/medium/high paint zones or claim the provisional frontage brush and growth timing are the original native zoning implementation. Curved, circular, rectangular and arc road construction remain unfinished; no inert shape or block-size controls are exposed. The previous area-zoning substitute remains withdrawn.
