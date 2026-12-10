# SimCity (2013) â€” native browser reconstruction

Version 0.2.80 preserves inactive traffic queue slots across movement and saves, accepts timers that expire after their original speed integration, and retains original destination-query arithmetic on zero-span junctions. City-opening failures now remain visible on the region screen. Walking Sims are still in development.

Version 0.2.79 fixes immediate re-pausing when an original vehicle holds or yields its preferred lane. The original flags remain intact during movement, without resetting cars or city progress.

Version 0.2.78 connects original stopped-car route refresh and lane changes through junctions, using captured original curve basis vectors. These fix traffic states reached by workplace construction trips. Walking Sims and ordinary commuting remain in development.

Version 0.2.77 fixes a missing original lane-selection mask that could freeze camera rendering after road upgrades. A reported simulation error now pauses while keeping the camera and save controls available.

Version 0.2.76 connects original construction trucks and incoming residents' cars to the native city rules, roads and junctions, with their bundled original artwork. A normal city now creates moving cars, delivers a resident to its home, creates the home's original worker stock, and cleans up completed trips. Native progress survives shared saves and offline reload/reconnection. Walking Sims, service traffic and full game fidelity remain unfinished. [Integration evidence and current limits](docs/native-city-traffic-integration.md).

Version 0.2.72 restores the original approach avenues missing between city entrances and regional highways, and the original city-side railway sections that were incorrectly clipped away. It uses the selected city's original curves and shared native road artwork while preserving saved streets, buildings and pending edits. [Connection geometry and remaining simulation gaps](docs/city-region-connections.md). This fixes rendering; moving traffic, walking Sims and native regional journeys remain unfinished.

Version 0.2.71 restores a visible Info / Inspect button using the original info icon. It remains available for visiting cities and exits construction before selecting buildings or roads. Existing building details, density information and utility shutdown/reopen controls remain available. The inspector code had survived the toolbar migration, but its visible entry had been dropped.

Version 0.2.70 adds original SCRUI construction palettes for all eleven existing building services, including original item cards, paging, Parks/transit submenu buttons, selected/disabled states and reveal animations. They dispatch the existing placement path, replace the duplicate building overlay and retain rotation, snapping and auto-demolition controls. Native HUD, budget and population panels remain in use. [Coverage and validation](docs/native-city-ui.md). Moving traffic, walking Sims and full original-interface fidelity remain unfinished.

Version 0.2.66 replaces the mismatched category glyphs and HUD button skins with the actual original service-palette normal/selected images and category-button layout artwork. Parks now has its native Basic/Sports/Nature/Plaza/Formal hierarchy; Mass Transit has Buses/Streetcars/Trains/Boats/Planes. Original editor-only park parts are excluded from new root placement. Bundled buildings dispatch placement normally; recovered entries without integrated building assets remain visibly unavailable. [Native menu coverage](docs/native-service-menus.md).

The earlier controlled worker-departure checks exercise original construction completion, workplace registration, carried resources and native startup. Ordinary construction and incoming-resident journeys are now connected in 0.2.76; walking and complete employment/service journeys remain in development. [Native departure evidence](docs/native-worker-departures.md).

Version 0.2.65 enables drag-drawn winding roads using the recovered original simplification/smoothing fitter and selected-road asset settings. All 128 complete original fitter executions match exactly; construction is atomic, with previews, cancellation and compatible saved/offline/server replay. New circles use inherited native menu limits while earlier pending commands retain their old geometry. Original UI fonts, native service/road keyboard shortcuts and Shift rectangle/ellipse constraints are restored. Moving traffic, walking Sims, native grading/bridge behavior and full interface parity remain unfinished. [Drawing coverage and verification](docs/winding-roads.md).

Version 0.2.64 adds complete circle and ellipse road loops with terrain previews, whole-loop costs and clearance, cancellation, save and offline/server replay. Four original arc requests feed the recovered quarter-ellipse sampler; 504 original-code executions match under explicit angular inputs. Quarter/half turns are derived from the captured full-turn Float, not separately captured protected constants. The native fallback minimum extent/aspect settings are used; full tool-setting overrides and native modifier gestures remain unfinished. Circle and Ellipse buttons expose the two supported constraint branches. Curve ribbons now share cross-sections at bounded unbranched sampled joins. Freeform/curvy roads, moving traffic, walking Sims and full original interface parity remain unfinished.

Version 0.2.63 adds atomic rectangle and constrained-square road drawing to the bottom road palette, including terrain/clearance previews, whole-outline costs, cancel, save and offline/server replay. The outline candidates use the recovered native rectangle function and original definition widths. Junction fill follows the contributing carriageway strips instead of filling the entire convex envelope at acute joins. Freeform/curvy and circle tools remain unavailable; moving traffic and walking Sims are still unfinished.

Version 0.2.62 replaces the left construction sidebar and duplicate toolbar with bottom service palettes and a compact city HUD. Roads and implemented services use original category/shape artwork and original road/building thumbnails; inventories follow the recovered parent-specific menu order. Selection, placement, rotation, close/Escape, budget/map controls, manual Save, pending-work export and read-only permissions remain functional. Full native interface parity, remaining road shapes, traffic journeys and walking Sims remain unfinished.

Version 0.2.61 fixes abandoned buildings repeatedly invalidating all development plans every tick. Blocked growth inspections now reuse their placement result and reject distant footprints before expensive overlap checks. The inspector labels blocked growth as paused and gives the actual blocker. A 417-lot exported test city produced identical saved states over 24 ticks; local simulation time fell from 4.61 seconds to 0.33 seconds. Tax/water recovery, completion after clearing a real blocker, save/replay equivalence and the single abandonment transition have regression coverage.

Version 0.2.60 restores original service-category artwork in a bottom service strip, with functional Power, Water and civic inventories, grouped RCI zoning, selection states and disabled read-only controls. It replaces the duplicate generic category rows. This is an incremental interface restoration: the rest of the HUD, native construction palettes, all road modes and moving traffic/Sims remain unfinished.

Version 0.2.59 adds terrain-draped circular road arcs with previews, atomic charging, saved geometry and offline/server replay. Drag the starting tangent, release, then click the endpoint; Escape cancels. The original building catalogue now includes 76 directly bound RCI unit variants (73 distinct meshes), covering the 27 supported zone/cohort/density combinations. New zoning selects multiple original low-cohort variants and density growth retains that cohort. Existing saves keep their selection policy. Native wealth progression, all other road shapes, the original interface, visible traffic and walking Sims remain unfinished.

Version 0.2.58 puts building inventories above long hints, keeps construction categories compact on mobile, and adds the original Bus Terminal with municipal garage and Park and Ride under **Mass Transit**. Original models, textures, lots, icons, prices, selection, rotation, placement and saved identities are supported. Bus dispatch, passenger journeys, moving Sims/traffic and actor animations remain unfinished. [Transport inventory and limits](docs/transit-inventory.md).

Engine work now composes recovered ordinary-road vehicle movement with world-position/direction commits, matching 264 original pose queues and 512 consecutive lane/pose frames. This is not yet integrated into live city traffic; departure scheduling, route transitions, actor creation and pedestrians remain unfinished. [Source comparisons and integration requirements](docs/original-vehicle-motion.md).

Version 0.2.57 adds the original Large Fire Station (including its authored starter garage) and Police Precinct to the Fire/Police inventories. Their original models, material inputs, lot surfaces, icons, footprints, construction prices and upkeep are bundled and loaded on selection. Placement, rotation, preview and saved identities work. Dispatch, coverage, fire/crime dynamics and moving Sims/traffic remain unfinished. [Emergency-service details](docs/emergency-services.md).

Version 0.2.56 adds the original Sewage Outflow Pipe, Sewage Treatment Plant, Garbage Dump and Recycling Center, with starter assemblies, textures, lot surfaces and source prices. Open **Sewage** or **Waste Disposal** in the construction menu, or select those categories under Plops. Construction and saved identities work; sewage processing, waste collection vehicles and recycling dynamics remain unfinished. [Details and limits](docs/waste-services.md).

Version 0.2.55 adds selectable original Solar, Coal, Oil and Nuclear Power Plants and the Water Pumping Station, including their starter modules, textures, lot surfaces and prices. Power and Water now have visible inventories, loading/preview, rotation and item navigation. Original on/off and maintenance bindings cover these assemblies. Supply totals remain provisional; full fuel, pollution, groundwater and distribution behavior is unfinished. Moving Sims/traffic and native road-shape tools remain unfinished. See [utility details](docs/expanded-utilities.md).

Version 0.2.54 adds the original Hospital, High School (including its bus-lot attachment), Community College and University to the Health/Education inventories, with recovered models, textures, lots, prices and upkeep. Placement and save identity work; health coverage, teaching, students and service traffic remain unfinished. The later utility expansion is described above; road shapes are still pending.

Version 0.2.53 added directly accessible construction categories and selectable original building thumbnails with prices. Road-shape construction and moving Sims/traffic remain unfinished.

Version 0.2.52 added staged city-loading feedback, remembers guest credentials before region downloads finish, and hides Reconnect while online. Cached city ownership and pending edits remain isolated by identity. Visible pedestrian/vehicle simulation is still unfinished; traffic rule data does not yet create visible agents.

Version 0.2.51 fixed building material selection: packed Direct3D vertex colours now supply the red channel as the original shader expects. All 31 model exports have corrected material indices, restoring authored walls, windows, roofs and trim. Geometry, animation extensions and city save formats are preserved. Original per-building palette variation remains separate unfinished work.

Version 0.2.50 adds distinct Government, Health, Fire, Police, Education, Mass Transit and Parks inventory categories, category navigation and original service-menu keyboard shortcuts. Zoning now exposes low/medium/high density road choices and existing-road upgrades; inspecting a zoned building shows its development progress. Density is governed by adjoining road capacity, not a separate high-density paint tool. Original frontage zoning, curved-road tools, service simulation and traffic remain incomplete. [Construction controls](docs/construction-tools.md).

Version 0.2.49 adds tool-panel controls to rotate utilities and civic plops, reset their rotation, and choose the previous/next civic building or park. The indicator, preview and placement share keyboard/pad rotation state. Original Ctrl+R/C/I zoning shortcuts are documented in Help and tooltips. Full original junction meshes and drag zoning are still being reconstructed. [Tool controls](docs/construction-tools.md).

Version 0.2.46 withdraws the replacement rectangle-zoning interface introduced in 0.2.45. It did not reproduce the original road-frontage tool. Existing cities and pending area commands remain replayable. Original drag/CTRL roadside fill, unzoning and native zone/lot separation are being reconstructed; the remaining brush/parcel model is still provisional, not original-tool parity. [Correction and source evidence](docs/original-zoning-tools.md).

Historical 0.2.45 (interface withdrawn in 0.2.46) added **Drag area** zoning alongside the paint brush, with a colored frontage preview and controller corner placement. Existing property is preserved. Serviced area-zoned frontage grows through medium density into original high-rise models; growth guidance appears beside the zoning controls. Traffic and walking Sims remain unfinished. [Controls, growth and limits](docs/area-zoning.md).

Version 0.2.44 stops counting the wind plant’s job slots while it is shut down. All six recovered worker entrances require its original OpenForBusiness flag. The HUD and inspector retain total capacity beside estimated open slots; actual employment and commuting remain unfinished. [Evidence and limits](docs/workforce-gates.md).
Version 0.2.43 stops wind/tower maintenance when shut down, using recovered expense programs and resource keys. Inspect shows the current charge. Older pending work retains its original costing until saved. Full utility generation, delivery and workforce behavior remain incomplete. [Source, compatibility and limits](docs/utility-maintenance.md).
Version 0.2.42 runs the original registered construction affordability checks and creation-bound turbine/module debits during live placement. Prices are unchanged, and charges are staged before demolition or placement. Full utility production and maintenance remain incomplete. [Source, interpretation and limits](docs/original-construction-rules.md).
Version 0.2.41 opens cached shared cities without waiting for the region server. One background check establishes connectivity, preserves ordinary manual drafts, and refuses to silently switch a cached city to a different guest identity. Regional refresh remains every five minutes. [Recovery and limits](docs/pages-offline-regions.md).
Version 0.2.40 hosts the actual game and assets independently on GitHub Pages. The same shared city can continue from its browser cache during a region-server outage, retain pending work through reload and sync on reconnection, with explicit conflict handling. Cities default to Open; owners can protect them. Guest play needs no login; creator display names are optional. [Architecture, controls and limits](docs/pages-offline-regions.md).
Version 0.2.39 adds automatic road- and space-limited low/medium/high RCI development, original building normal maps and textured zone ground. Growth timing and demand remain provisional. Inspect shows development progress and blockers. Saves remain explicit or optional every five minutes. [Evidence, compatibility and limits](docs/density-and-textures.md).
Version 0.2.38 fixes manual saves failing above 16 KB: the proxy now matches the API’s 2 MB limit, and HTML service failures produce a readable error while retaining the draft and retry ID. Existing open tabs can retry Save without first reloading. [Save fix and verification](docs/save-request-limit.md).
Version 0.2.37 replaces the 30 FPS draw gate with a drift-resistant 60 FPS active-render target, preserving idle redraw suppression. A controlled RX 580 / Chrome 1600×1000 test increased camera-motion rendering from about 23 to 60 FPS with the same scene. [Measurement and limits](docs/frame-rate.md).
Version 0.2.36 adds road upgrade/downgrade tools using the original type links, preserving existing junctions and nearby lots. Upgrade pricing remains provisional. [Road actions and source evidence](docs/road-upgrades.md).
Version 0.2.35 adds owner city reset, optional construction auto-demolish, road-aligned building placement and a bounded snapping grid. Reset is available from the region screen even when a city cannot load. [Controls and limits](docs/construction-tools.md).
Version 0.2.34 opens street/avenue junctions using the same graph as road connectivity, removing curbs, medians and lane stripes through at-grade joins. Existing city roads benefit on reload. Native turn lanes, signals and grade-separated crossings remain unfinished. [Junction repair and limits](docs/road-junctions.md).
Version 0.2.33 restores original normal-atlas coverage for lot bases, blending partial coverage over the rendered terrain. Native lawn colouring and SDF-base mode selection remain unfinished. [Source and verification](docs/original-lot-coverage.md).
Version 0.2.32 executes the original base-game fire-truck create/load pair through an explicit registered-handler handoff. Earlier station gates, actual routing/motion and fire service operation remain unfinished. [Source and limits](docs/original-service-dispatch.md).
Version 0.2.31 recovers original bus/commuter destination groups and implements the explicit departure-capacity preflight. This is traffic-engine groundwork; moving vehicles and automatic trips remain unfinished. [Evidence and limits](docs/original-transport-plans.md).
Version 0.2.30 fixes rotated lot selection/overlap and construction outlines, and allows demolition across the full visible road width. [Building-tool fixes](docs/building-tool-footprints.md).
Version 0.2.29 adds the original High Density Streetcar Avenue, including its authored rail ribbons, construction cost and separate tram lane declaration. Streetcar vehicles and service operation remain unfinished. [Recovery and limits](docs/streetcar-avenue.md).

[Play on GitHub Pages](https://mysticalg.github.io/simcity-2013-native-js/) Â· [Region service](https://www.id-recordings.com/simcity/) Â· [Source](https://github.com/mysticalg/simcity-2013-native-js)

**Visible construction update (0.2.28):** road-edge/end snapping and free-angle roads fix missed joins. Open **Plops** (keyboard **8**) for fourteen original civic buildings and parks, with original model previews, prices and upkeep. New models load only when selected or needed by a city. Service vehicles, coverage, visitors and progression are still in development. [Changes and controls](docs/road-joins-and-civic-plops.md).

The original city-entry interchange is now rendered at its shipped site transforms, with its recovered road atlas. A bounded band of original regional ground now surrounds the city; the ordinary regional freeway now follows its original curves around that band. Original ordinary railway track ribbons now follow their authored regional curves too. Dedicated bridges/tunnels, rail foundations and full traffic behavior remain incomplete. [Railway recovery](docs/original-railways.md). [Freeway recovery](docs/original-highways.md). [Surroundings recovery](docs/original-surroundings.md). [Road recovery](docs/original-roads.md).

An editable JavaScript/WebGL reconstruction using assets and unit configuration recovered from the installed PC game. The current release is an early playable development slice, **not a finished port or a fidelity claim**. It contains no emulator, streamed desktop, ROM picker or local installation dependency at play time.

## Economy multiplayer update

Nine Cape Trinity instances, one original Sunrunner Bay instance and one original Whitewater Valley instance provide **34 city sites across 11 public regions** using shared cached assets. These use three distinct original templates. Preview any site without claiming it. Regional summaries refresh every **five minutes** and on entering region view. City clocks and pause/speed controls are independent; edits and simulation stay local until **Save city**, or **Autosave (5 min)** when enabled. Autosave is off by default. There are no per-click or per-plop region writes. [Performance details and remaining fidelity limits](docs/economy-mode.md).

Wind plants and water towers now have Shut down / Reopen controls using the original player-rule program, with original switch effects. Keyboard O and controller X work in Inspect; current maintenance falls to zero when closed (0.2.43). [Utility control details](docs/original-unit-controls.md).

The original budget adjustment chain now cancels matching income and expenses before treasury settlement. This fixes money appearing in low-cash cities. Tax production and hourly timing remain provisional; utility shutdown charges now use recovered rules (0.2.43). [Budget recovery](docs/original-budget-adjustment.md).

## Playable now

The SQL-backed hosted server supports public Cape Trinity, Sunrunner Bay and Whitewater Valley guest claims, read-only site previews and city visits and shared server-executed construction. Its cities use original heightfields, avenue curves, ecology fields and recovered ground textures. Fresh isolated browser sessions verified the hosted claim/edit/visit workflow and shared updates. The Pages frontend contains the game and assets and connects to the shared region API. See [server setup and limits](server/README.md) and [terrain recovery](docs/terrain.md).

- Original zone/global state recovery now retains 2,426 resource amounts per unique city layout with source hashes. The wind overlay displays original starting wind values without downloading these full tables. [Recovery boundaries](docs/original-globals.md).
- Wind-plant and water-tower construction previews show the original textured models before spending money, including the plant's attached turbine. Moving the preview reuses source geometry and textures. [Placement preview details](docs/construction-preview.md).
- Select original water-table, coal, ore, oil and wind starting-field overlays. Each field downloads only on selection; repeated selections use the cache. These fields do not yet simulate depletion or changing weather.
- Road ribbons now conform to the rendered terrain on hills, with cached projection and shared original textures. Native grading and retaining walls remain unfinished.
- Draw six original street/avenue types connected to the regional entrance, and upgrade or downgrade supported city roads; paint residential, commercial and industrial lots. The road selector, Q/E and pad X cycle the recovered choices, including High Density Street and Medium Density Avenue.
- Grow original buildings, supply wind power and water, inspect connectivity, collect a budget and bulldoze lots or roads. Wind plants assemble their preplaced turbine from recovered attachment transforms and now include the original upper/blade geometry. Packed animation deformation is recovered, while automatic native motion remains unfinished. The original three-rule adjustment chain and treasury pair now run through native resource-bin arithmetic; their raw input totals and timing are still provisional.
- City ownership and saves persist in SQLite on the server. Use Save city to publish pending edits. Optional autosave runs every five minutes; guest cookies retain ownership across reloads. Leaving or closing with unsaved work warns before discarding it. Concurrent saves from another tab are rejected and retain your local draft.
- Keyboard, mouse and standard browser Gamepad API controls, connection/disconnection handling and dead zones.
- Original recovered UI sound effects enabled by default; Start unlocks audio, with mute and volume controls.
- UI sound extraction follows typed original Wwise event/action/sound references, with source receipts and decoded-PCM comparison against the bundled clips. Construction-specific routing remains unfinished. [Audio recovery boundaries](docs/original-audio-paths.md).
- Wind plants and water towers include their original resource-backed tree slots and source tree models. These load only when needed and render in shared instanced batches; seasonal and terrain-wide forest behavior remains incomplete. [Tree recovery details](docs/original-lot-trees.md).
- All assets used by the hosted runtime are bundled in this repository.

The native rule interpreter now distinguishes carried transaction resources from nearby-building inventories, backed by 27 exact readable/compiled script matches. Original worker-return accounting runs against explicit arrival fixtures; autonomous commuting and motion remain unfinished. This engine work adds no live traffic or automatic saves. [Transaction recovery](docs/original-transactions.md).

The interpreter also supports the original free-capacity operand form, matched to an installed literal script. Worker-arrival slot checks now execute without inventing resources; autonomous arrival and traffic remain unfinished. [Source and verification limits](docs/original-free-capacity.md).

Original dynamic `atMost` and `atLeast` resource comparisons now resolve through the shared unit/global interpreter, backed by readable-script and compiled-row matches. Their connected-unit, agent and scheduling gates remain mandatory. [Dynamic predicate recovery](docs/original-dynamic-predicates.md).

Original single-link resource rules now execute against explicit reciprocal unit connections. The recovered wind plant/turbine tree passes native peak-power contribution accounting without double-counting; the live utility loop and general module dispatch remain unfinished. [Connected-unit recovery](docs/original-connected-scope.md).

## Recovered evidence and remaining limits

The original transport registry now produces 5,799 reference records before loading and finalizing 154 path definitions, using recovered visual binding and compatibility rules. Complete original-code compositions match the produced reference links and all 154 path masks; lookups use binary search without rescanning the map. This remains internal road/traffic infrastructure; other registry classes, full road tools and moving agents are unfinished. [Registry evidence and limits](docs/original-transport-registry.md).

The source is the installed **PC SimCity / SimCity (2013)** executable with file/product version **10.3.4.0**. The current version file records build `672506761`, changelist `997255`, April 24, 2026. A read-only recheck on December 4 found no changes in the 15 tracked extraction inputs or either located SimCity executable. This does not establish that every component or DLC is installed. Cities of Tomorrow data is present. This is separate from SimCity SNES and SimCity 4 projects.

`docs/installation-snapshot.json` records observed files, versions, sizes and SHA-256 hashes. The app package contains 2,489 resources. The latest available main script package, `SimCity-Scripts_287520926.package`, contains 10,367 property resources and one compiled rule library. All 10,367 property resources parse with exact byte consumption. No source installation file was modified.

`assets/catalog.json` links each recovered gameplay unit to its visual model, footprint, inherited numeric properties and known property names. `assets/provenance.json` records model hashes. UI and sound provenance live beside their assets. Examples recovered from these files include six residents for a low-wealth house, a Â§3,500 / Â§100-hour water tower, and a Â§3,000 wind base plus a Â§5,000 preplaced turbine (each Â§40-hour maintenance).

The 11 catalog configurations currently reference 10 unique original models. The native renderer reads recovered vertex/index/normal/UV data and reconstructs base/top material palette sampling from original textures. It is not using screenshots or generic replacement buildings.

**Still provisional:** road mesh/pricing (Â§4/m), zoning placement, growth/occupancy schedules, density selection, utility distribution, employment effects, tax collection, and service module placement. Utility supply/demand currently uses ratios of recovered amounts and rates; that is an inference, not a verified reproduction of the original scheduler. The base/top material implementation omits full normal/relief/interior rendering and some animated attachments. Cape Trinity terrain, plots and starting avenues are recovered; original regional simulation is still incomplete.

The main compiled rule library has SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Its 5/2/14 container parses to exact end-of-file with 28,441 unit records, 573 global records, 56 map records and 95 zone records. These counts do not imply those rules are implemented.

The small turbine's original 22-record wind bundle now retains its animation connection gate, resource declarations and generation chain. Its four-unit wind threshold and configured 40-unit production leaf execute in bounded tests. Full scheduling, delivery and automatic animation remain incomplete. [Wind rule details](docs/original-wind-rules.md).

The original seven-rule environment bundle now retains its global schedules and dynamic operands. Bounded tests execute rain-state changes and pollution rollover against original capacities. Native scheduler/random-state integration and weather rendering remain incomplete; these rules do not yet evolve weather in gameplay. [Environment rule details](docs/original-environment.md).

`assets/rules/economy.json` contains the original global records `C974BE8C` and `C8D0B57C`, including source byte offsets and the debit-to-credit link. `src/bin-rules.js` executes their resource operations with integer bins, resource eligibility, input/capacity limits and configured application bounds. The current city loop supplies provisional adjusted-income/expense totals and invokes the pair hourly. The original upstream producers, complete chain semantics and original root scheduling remain unresolved. The three budget capacities and the 50,000 starting treasury now come from original global-bin declarations, with source receipts; the full declaration table is not fetched during play. [Global capacity recovery](docs/original-global-bins.md). This is native game-data interpretation, with no CPU or console emulation.

**Not implemented:** complete GlassBox rule execution, individual traffic and pedestrian agents, complete original regional interactions, complete building/service catalogs and modules, trade, disasters, missions, unlocks, DLC gameplay, original save compatibility or full original audio/music scheduling. Original compiled rules are not JavaScript: decoding their records alone does not recreate their conditions, runtime property specialization, transport and scheduling behavior.

The present files are sufficient for this development slice. No specific missing game component has blocked it. The installation and DLC completeness have not been established. If the installation is updated, compare the source snapshot and re-extract affected resources; do not assume this snapshot still describes the files.

## Controls

| Input | Action |
| --- | --- |
| Left click / drag | Place; draw a straight road; paint zones |
| Right drag / middle drag / wheel | Pan / orbit / zoom |
| WASD | Pan |
| 0â€“7 | Select tools |
| Q / E | Rotate service placement |
| Space / Escape | Pause / inspect |
| Pad left stick / right stick | Cursor / pan |
| Pad A / B | Place or set/end a road / cancel |
| Pad LB / RB | Previous / next tool |
| Pad D-pad up / down | Zoom |
| Pad X / Start | Rotate / pause |

Pad A starts the game from the initial menu. Back opens Help; A or B closes it. In Help, D-pad up/down scrolls and left/right adjusts effects volume. Y saves the city. Software tests and browser input simulation do **not** establish physical-controller behavior; that remains unverified.

## Run and edit

Serve this folder as static files, for example `python -m http.server 8193`, and open the local HTTP URL. A build step and network-loaded JavaScript dependencies are not required. The Three.js runtime and its license are bundled under `vendor/`.

- `src/simulation.js`: city state, roads, zoning, economy integration and save format.
- `src/bin-rules.js`: native resource-bin checks/updates and recovered adjusted-budget execution.
- `src/renderer.js`: native WebGL scene, original model loading and material reconstruction.
- `src/input.js`: pad dead zones and connection/button handling.
- `src/main.js`: controls, original effects and interface.
- `assets/`: runtime assets and provenance.
- `tools/`: read-only DBPF/RefPack, property and RW4 extraction sources.

Run `npm test` for the simulation/data/input checks. `npm install` is only necessary to update vendored Three.js; the pinned package version is recorded in the lockfile.

Rebuild building assets with Python and Pillow:

```powershell
python tools/recover.py --game-root 'C:\Program Files\EA Games\SimCity'
```

This reads the installation and writes the selected runtime assets to `assets/`. It chooses the newest available main script package by its numeric suffix. It does not install missing game components, alter the installation or publish anything. This also rebuilds the two selected budget records from the compiled rule library. The existing Ogg files are converted original Wwise clips; their event â†’ action â†’ sound â†’ media provenance is included. To rebuild those clips and the UI icons, use the included media extractor with your local codec tools:

```powershell
python tools/recover_media.py --game-root 'C:\Program Files\EA Games\SimCity' --vgmstream 'path\to\vgmstream-cli.exe'
```

This additionally requires FFmpeg on PATH. The hosted game itself never requires extraction or codec tools.

## Attribution

The package/RW4/property decoders and base/top material implementation were informed by [OpenSCP](https://github.com/FluffyChi-Xing/fluffy-open-scp), an MIT-licensed format toolchain. Its license and descriptor registry are retained under `third_party/OpenSCP/`. Game art, branding, data and sound remain original game assets; the third-party software licenses do not relicense those assets. Three.js is MIT licensed, with its license under `vendor/`.

## Support

[Buy Me a Coffee](https://buymeacoffee.com/dhooksterm)

**Donate with crypto â€” Solana (SOL)**

```text
G7UcLGoFL8fMuJk1D2eHBCtX8sLYedLZygg4kmK9Kwuw
```

Original avenue and street diffuse ribbons now render from recovered component dimensions and atlas UVs. Construction and zoning account for 48 m avenues and 24 m streets. See [road recovery and remaining limitations](docs/original-roads.md). Original traffic agents, native junctions, bridges and regional trading remain unfinished.

Original lane tables and 196 car-agent speed profiles are now recovered with source receipts. City road access uses a cached graph gated by native car-lane availability, and Inspect reports lane count/width/connectivity. Agent movement and congestion are still incomplete; see [traffic evidence and limitations](docs/original-traffic.md).

Residential labour estimates now use recovered worker/shopper capacities instead of a fixed population fraction. Original worker departure records and corrected transport parsing are preserved for simulation integration; actual commuting is still incomplete. See [commuter evidence and runtime limits](docs/original-commuters.md).

Routing now applies recovered vehicle path-filter declarations. Live routing data is 4.2 KB; full research receipts stay outside normal play downloads. Original workplace admission predicates and delivery registrations are implemented as development components, with actual commuter trips still incomplete. [Details and limits](docs/original-destinations.md).

Sunrunner Bay adds original Corsair Coast and Plunder Point terrain, ecology and entrance roads. Template-aware caches and SQL layout selection keep equal city UIDs separate. [Region recovery, previews and limits](docs/original-region-templates.md).

Whitewater Valley (`Confluence`, environment `beaf0510`) adds five original sites: Brakeman’s Folly, Whitewater Crossing, Twain, Elm Grove and Riverbend. Its overview crop aligns to the native 8 m field without changing authored city positions; Twain retains its original X coordinate of 2550 m. All five city fields, ecology, maps and bootstrap curves have extraction receipts. Traffic execution and original environment rendering remain incomplete.

The original Paris patrol transaction can now be created and loaded from its declared 15-bin prototype through an explicit native rule boundary. Connected-unit and reachability gates, dispatch and moving traffic remain incomplete. [Creation source and limits](docs/original-agent-creation.md).

Original immediate rule continuations now share a bounded dispatcher used by the live budget adjustment and utility switches. It preserves both branch identities and stops at unsupported steps with a partial trace. [Source evidence and remaining limits](docs/original-unit-chains.md).

The original three-rule turbine production sequence now executes with source global bins, scaled production accounting and transmit cleanup. Map/global property selectors are reconstructed from the full installed slot census; automatic utility scheduling and traffic remain unfinished. [Evidence and limits](docs/original-property-scopes.md).
