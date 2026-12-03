# First development slice verification — 2026-12-03

This records the tested development build, not original-game parity.

- Seventeen Node tests passed, including nine compiled-resource/bin tests and eight city/data/input tests: recovered configuration values; disconnected growth; regional road intersections; original wind construction/maintenance amounts; failed placement/funds; disconnection; save round trip/rejection; pad dead zones/reconnection.
- Fresh Playwright Chromium contexts used because the in-app browser connection timed out. Desktop 1440×960 and mobile 390×844 were checked. The mobile browser had no horizontal overflow.
- Pointer workflow: three roads, residential/commercial/industrial zoning, power and water placement, growth/time advance, save, bulldoze and restore. It produced 30 residents, 93 jobs, connected services and a restored identical save.
- Four original Ogg effects decoded in the browser; playback sources were started after the Start gesture. Audio mute toggled correctly. This verifies browser decoding/playback invocation, not subjective speaker output.
- Simulated Gamepad API: A started the initial menu, RB selected the road tool, Back opened Help, D-pad changed volume, A closed Help, Y saved, and disconnection cleared input. Physical-controller behavior is unverified.
- Re-running the packaged read-only extraction tool against the current installation reproduced every selected building asset byte-for-byte. No rebuilt catalog, model, texture or provenance file differed. The media extractor also reproduced identical decoded PCM for all four original effects and byte-identical UI images/provenance.

## Hosted verification

The first Pages deployment was verified in a fresh Chromium context using only `mysticalg.github.io` requests. It loaded all required assets without errors, built a city through pointer controls, grew it using the live 10� speed control, supplied power/water, and saved, bulldozed and restored identical state. That run reached 24 residents and 93 jobs. Version 0.1.1 additionally includes 13 recovered wind-plant jobs in the total and restores autosave when there is no manual save. The job count is covered by a Node test; the autosave fallback passed a browser check.

## Original rule subset in 0.1.2

The installed main AEB hash matches the reference format sample. The container reader consumes all 5,947,232 bytes exactly: 28,441 unit rules, 573 global rules, 56 map rules and 95 zone rules. Raw records and scope operations were decoded internally; this is not evidence that the whole engine executes.

The shipped subset consists of global adjusted-expense rule `C974BE8C` at byte 4,303,253 and adjusted-income rule `C8D0B57C` at byte 4,303,357. Their original resource operations, limits, masks and link are copied from the installed bytes. Native tests cover their ordinary and insufficient-funds results, integer bins, negative-output range conditions, capacity limits, missing bins, explicit rejection of unimplemented dynamic behavior, and native partial-write failure behavior. A city integration test verifies that an original wind plant incurs the recovered 80-unit expense through `C974BE8C`.

Inputs to AdjustedIncome/AdjustedExpenses, hourly invocation and the current maximum bin capacities remain provisional. Full scheduler, unit/agent/map rule execution, property specialization and most control/transport behavior remain incomplete.

## Visual comparison ledger

Reference: recovered original assets and their numeric material data; no generated art concept was used because the requested reference is the installed game. Browser screenshots were inspected directly with the image viewer.

| Point | Observation / action |
| --- | --- |
| Branding and tools | Original logo and category/zoning PNGs load; the coffee footer sits below controls. |
| Buildings | Original model triangles, normal vectors, UV domains and material palette data render in the city. Shapes are not substitute boxes. |
| Material treatment | Native base/top palette sampling is implemented; relief, complete normal/interior shaders and animation remain incomplete. No full visual-parity claim. |
| Desktop layout | Statistics, tools, save/audio actions and simulation speed controls remain visible at 1440×960. |
| Mobile layout | Adjusted the tool panel below statistics; reduced long toolbar labels; prevented initial Help autofocus from scrolling its heading offscreen. |
| Initial play guidance | Added an anchored regional-entrance label so the first road connection is identifiable. |
| Copy | Build status and provisional behavior are explicit in Start, Help and README. No claim of a completed game. |
| Terrain and road geometry | Flat test terrain and simple native road geometry are intentional current limitations, not recovered original regions. |

## Owning sources

- Installed executable and package fingerprints: `installation-snapshot.json`.
- Runtime source/configuration: `../src/` and `../assets/catalog.json`.
- Original model receipts: `../assets/provenance.json`.
- Original UI/audio receipts: `../assets/ui/provenance.json`, `../assets/audio/provenance.json`.
- OpenSCP reference commit: `a82641793ca8426c2bfd0ff11a4a28c0ad800fbf`.

The first slice is playable. Full original simulation, complete gameplay systems and original visual fidelity remain unfinished.
