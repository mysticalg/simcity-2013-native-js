# Winding roads and native interface inputs — 0.2.65

Choose Roads → Curvy, hold the mouse button and draw a path, then release to build. The entire fitted road is previewed and charged together. Escape or right-click cancels. Unsupported terrain, insufficient cash or an uncleared lot rejects the entire construction. Roads are stored as the existing sampled segment format, so old cities remain compatible.

The road palette now supports straight, freeform/curvy, rectangle/square, circular arc and circle/ellipse shapes. Shift constrains rectangle to square and ellipse to circle without changing the selected base tool. This does not establish native Shift behavior for every other shape. The browser's snapping and terrain clearance remain reconstruction adaptations; native elevated roads, tunnels, bridges, full grading and native attachment queries are unfinished. A controller can still place road endpoints; freehand controller tracing has not been validated.

## Original code and data

- Installed executable SHA-256: `4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35`.
- The freeform mode's unattached projected-anchor branch in `007d3fe0` rejects duplicate samples and prunes redundant intermediate anchors.
- `008b7660` performs planar simplification (`008b7360`/`0084b3a0`), sequential in-place three-dimensional smoothing (`008b6f80`), and final simplification (`008b74e0`). The browser port retains Float32 operation order. It is not a generic Bézier replacement.
- All seven recovered road menu entries inherit fitter settings: input tolerance 0.1, output tolerance 1, 40 passes, ratio 0.1, relaxation 0.9. The exact Float32 values and source hashes are in `assets/roads/drawing-runtime.json` and `drawing-source.json`.
- The selected road menus inherit circle minimum extent 24 and aspect limit 0.2. New circle commands carry `drawingPolicy:1`; absent policy preserves the earlier 0.2.64 fallback behavior for pending work. Existing saved road coordinates are unchanged.
- Quarter-ellipse angular inputs still derive from the captured full-turn Float; the protected quarter/half constants have not been separately captured.

`tools/verify_native_freeform_fit.py` executes the complete original fitter over 128 explicit point/configuration cases. Its only host boundaries are preallocated vector capacity and CRT byte fill/copy; no geometry calls are replaced. `tests/fixtures/native-freeform-fit.json` stores points, intermediate smoothing results and selected indices, without executable code. The JS outputs match every recorded value exactly. This verifies the fitter, not all original input acquisition, downstream grading or traffic.

Construction tests cover winding paths with both bend directions, whole-path validation, unchanged city on failure, cash, saved restoration, offline replay, original-terrain server replay, idempotent retries, malformed commands and legacy circle policy compatibility. Local browser checks cover Curvy selection and drag construction, service submenu navigation and original font loading. The available UI automation drag traces a straight pointer trajectory; an actual multi-bend hand gesture and physical controller remain unverified.

## Interface inputs and assets

The original regular/bold `EAAGSimCityStdBk` TrueType resources are bundled unmodified with receipts under `assets/ui/fonts`. Other scripts retain browser fallback. Road labels have room for the original typeface.

Service and road shortcuts follow the [original EA manual](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf): Shift+R/P/W open Roads/Power/Water, Ctrl+R/C/I select zones, road-menu I/O/U/H/J select straight/circle/curvy/rectangle/arc, R toggles the implemented upgrade action, 1/2/3 select simulation speeds, backquote pauses, and F3 opens the budget controls. O selects the unconstrained ellipse branch; holding Shift constrains it to a circle. Implemented service shortcuts dispatch to existing palettes. This is not complete native keyboard/camera behavior or full original UI parity: the budget/map panel remains an adaptation, park/module submenus and unimplemented simulation systems are still incomplete.

## Traffic remains blocked on specific evidence

No live commuter departure/arrival accounting or pedestrian actors are enabled in this release. Original models, route/queue/frame helpers and recovered rule declarations do not establish real journeys. The worker send rules require combined action/reachability/success-event behavior, including opcode 6 and a flagged event path whose owner interface/registry layout has not been validated for this executable. The administrator reader's code/constants capture is usable, but it does not contain dynamic unit inventories or that event trace. Repeating the same reader would not close the gap. A bounded dynamic collector needs validated registry roots, interface ownership/vtable bindings and event layout before it can safely capture the required departure/arrival state; installation and process memory remain unchanged. Decorative vehicles are not substituted.
