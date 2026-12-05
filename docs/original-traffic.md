# Traffic recovery status

`tools/recover_traffic.py` reads the newest installed `SimCityUserData/EcoGame/SimCity-Scripts_*.package` in place. It follows property inheritance with cycle checks, validates aligned lane-table columns, and bundles `assets/roads/traffic.json`. The current extraction contains seven road profiles, 196 car-agent speed profiles and 517 source-property SHA-256 receipts. The source installation is never written.

Recovered original simulation values:

| Road | Car lanes each way | Lane width | Base unit cost |
| --- | ---: | ---: | ---: |
| Low-density street | 1 | 4.5 | 4 |
| Medium-density street | 2 | 3.2 | 8 |
| High-density street | 2 | 4.4 | 10 |
| High-density avenue | 3 | 5.45 | 20 |

The values above come from path simulation group `40e0c400`. Lane rows use handler/count/width/unknown/offset columns `0bd81a2d` through `0bd81a31`. The car handler is `54abdf8c`; the original `0bd81a30` values are preserved without assigning them a meaning. Unit cost `0e76a7e2` resolves budget resource `0e76a7e3` to original simoleons `37964372`. The low-density street constructor now reads that recovered cost instead of a fixed literal. Exact source cost rounding, terrain grading and bridge charges remain unverified.

Car-agent group `40e0c600` and template group `48e0c600` provide handler `0a31a734` and maximum-speed property `0a2f86e4`. For example, the original ambulance agent `e3101f25` has a value of 15. These are raw original simulation values, not a claim about real-world units. The browser does not yet spawn or move these agents.

`src/road-network.js` constructs a derived graph from the city roads, splitting crossings, handling collinear overlaps and floating-point endpoint attachments. Car-lane availability gates traversable roads. The city's zoning/growth/utility road-access checks consume its regional reachability result. Shortest-distance route queries are available for subsequent agent integration. Roads can be inspected in the game for their recovered lane count, width and regional connection.

The graph is a native JavaScript reconstruction, **not recovered original pathfinder code**. Its planar junctions, endpoint tolerance and distance-only route choice are provisional. Native turn restrictions, elevated crossings, lane changing, vehicle spacing, acceleration, signal timing, congestion, demand/commuter generation, destination selection, regional traffic exchange and the original scheduler remain incomplete. Graph reachability therefore does not establish faithful original traffic simulation.

The graph is cached by road layout and rebuilt on construction or demolition, not every simulation tick. It is derived locally and does not add traffic sync packets or database writes. Save remains manual or optional five-minute autosave, off by default. No decorative cars or fabricated trips are used as substitutes for the missing behavior.


Transport path filters and the smaller live data file are now implemented; see [destination and filter recovery](original-destinations.md). Full original traffic behavior remains unfinished.

## Original generic car appearance and material recovery

`tools/recover_car_assets.py` follows `00b1b104:40e1c600:66b91bdf` through property `0d8c29c3` to appearance `00b1b104:40e02d00:dc01b946`, preserving its `0d897169` mesh-table order. Four meshes and all referenced material textures are recovered into `assets/traffic`, with source and conversion hashes. Table position does not establish variant or LOD selection.

The original shader record `0469a3f7:40212002:00000002` in `SimCity_App.package` supplies paint-palette sampling in texture slot 5, alpha-controlled diffuse blending from slot 0, and green/alpha normal decoding from slot 1. `src/vehicle-shading.js` keeps those inputs distinct from building materials and requires an explicit instance paint coordinate. The GLSL helpers are recovered separately from native lighting, reflections and interior passes. Six offscreen WebGL checks compared the diffuse and encoded normal output to the scalar helpers, within one 8-bit channel value; this is not a complete native-renderer comparison.

These assets/helpers are not requested during ordinary city startup and no traffic consumer is registered. Original trip scheduling, pose updates, movement, lane choice, arrivals and pedestrians remain unfinished. No decorative movement or service delivery is claimed.

## Original vehicle pose renderer

`src/vehicle-instances.js` provides a GPU instance batch for an explicitly supplied recovered mesh-table entry and caller-supplied world matrices/paint coordinates. It creates one instanced draw per original mesh part, shares geometry and texture resources, rejects malformed/capacity-exceeding batches before changing active poses, and skips unchanged buffer uploads. It does not own or dispose caller materials. Capacity limits are browser resource guards, not recovered native fleet limits. Model-table/LOD selection, vehicle existence, identity and pose production remain the transport system's responsibility.

`originalVehicleMaterial` binds original slots 0 (diffuse), 1 (GA normal) and 5 (paint palette). The recovered shader helpers replace the building-material path. Three.js supplies tangent frames, lights and shading; roughness 0.7 is a browser presentation value, not a recovered native material parameter. Native specular/reflection/interior/emissive passes and wheel/skin animation remain unfinished. Texture sampling setup in the test is a browser adaptation, not proof of original sampler-state parity.

A fresh headless Chrome render loaded the original 450-vertex car, compiled the material, and changed paint/pose inputs with visible pixel differences. One and 256 instances both used one draw call, one geometry and four renderer texture allocations in that isolated scene; unchanged input skipped updates. These are bounded rendering checks, not a frame-rate guarantee or native movement trace. The pose changes were synthetic and intentionally confined to an unsaved QA scene. No renderer is registered with ordinary city startup yet, no successful transport consumer is fabricated, and no new network/save timer is added. Original departures, routing, movement, arrival and pedestrian simulation remain incomplete.

## Original handler binding and display-position output

`tools/recover_vehicle_handler.py` verifies the source executable and captured-code hashes, direct handler registration (`54abdf8c`, label `Vehicle`), factory `00734b00`, constructor `00733190`, allocation size 0x2c0 and vtable `00d26b84`. Offset 0x74 resolves to `0083c940`. The receipt retains the contiguous method addresses but does not guess other methods' roles. Raw original executable/code files remain private under work/.

`nativeTransportDisplayPosition` translates the complete `0083c940` output calculation. A drone handler copies the stored position directly. For other handlers it checks the first shape-range axis, computes the signed length of the planar range midpoint (positive only when midpoint Y > 0), normalizes the stored direction with the original epsilon and adds that signed offset to stored position. An inverted first range axis produces no output write; the JavaScript result explicitly reports `written:false`. Zero direction does not invent an orientation or lane side.

All 192 original instruction executions match exactly. Inputs are synthetic native records, not current live traffic. Three additional tests cover signed offsets, zero directions, unwritten output, direct drones and the original registration binding. The shape-range semantics and record producers still require recovery. This is position output from existing state, not a motion integrator, route allocator, departure scheduler or proof of live moving traffic. Nothing is registered into ordinary city startup by this module.

## Original Vehicle update step scheduling

The registered Vehicle table's offset 0x94 points to `007368e0`, which dispatches `00736080` in bounded native time steps. `nativeVehicleStepSchedule` preserves the exact float32 subtraction sequence, cap 0.10000000149011612, strict remainder gate 1/65536, preparation decision and current/previous delta values seen by each inner update. Native time units have not yet been established, so the values are not labelled seconds or milliseconds.

All 128 original dispatcher runs match. The comparison executes original dispatcher instructions with explicit no-op preparation and inner-motion consumers; it verifies scheduling and state ordering, not movement. Zero input skips preparation and clears only current delta. A small positive ignored input still prepares, retains current delta and copies it to previous delta. The final tiny positive remainder is therefore not replaced by a guessed fixed tick. The pure JavaScript planner never modifies caller state and throws beyond 10,000 dispatcher rounds as a browser resource guard rather than silently clamping time.

The source receipt now verifies the dispatcher method-table binding, inner update call site and delta-field offsets 0x29c/0x2a0. Private decompilation identifies per-lane call `00735300` within `00736080`; the caller's preparation stages, queue traversal, inner dynamics, intersection logic and pose writes still need recovery. These entry-point mappings do not prove a working native traffic simulation, and no dummy motion consumer is installed into city play.

## Original per-lane speed request and lookahead caps

`nativeVehicleSpeedRequest` translates `00735300:00735a85..00735bd3`, using explicit original flags and state values. It preserves forced braking conditions, the original stopping-distance calculation, the 1.100000023841858 rate cap, current-speed cap, flag clearing and conditional 100-unit target cap. Values remain in unresolved native units; the helper does not invent a route, reason flag or lane side. All 256 isolated original block executions match with no helper hooks.

`nativeVehicleSpeedPlan` continues through `00735cd9`. It uses explicitly supplied original lookahead outputs, substitutes stored limits only on the original strict comparison, applies the squared-speed/distance adjustment, caps target by lookahead and context speed, and caps requested change by base rate times current delta. All 256 original pre/post executions match with an explicit lookahead provider boundary. The first-stage 1.1 rate cap is not falsely exposed as the final change cap.

These are planning fields at native offsets 0x160 and 0x168, not an integrated new velocity or position. Following-agent selection, lane-change/stop reason selection, lookahead generation, actual integration, transitions and route completion still require recovery. Caller state is not mutated and no dummy traffic consumer is installed. Input validation and nonfinite-result errors are browser guards, not claims about all native corrupted-state behaviour.

## Original speed integration and stopped timers

`nativeVehicleIntegrateSpeed` translates the complete `0071db30` routine with explicit original state. Acceleration uses the separate field at 0x34 times current delta; braking subtracts the already planned change at 0x168. Both clamp at target 0x160. It advances the common elapsed field, decrements the stop countdown and increments stopped time when speed is zero and raw flag bit 1 is clear. Otherwise it resets the countdown to the original constant 5 (`00d26ad0`) and clears stopped time. These raw units remain unresolved.

All 256 complete original instruction executions match exactly with synthetic native records and no helper hooks. Additional checks distinguish acceleration from the braking request, target clamping, the stop flag and caller-state preservation. This routine changes speed and timers; it does not advance lane position, choose a trip, transition through an intersection, produce a pedestrian or create live city traffic. The native caller runs it before calculating lane travel distance from the resulting speed and delta. Lane advancement, route/queue state and pose production remain separate work.

## Original ten-sample lane travel cursor

`src/lane-distance.js` translates complete `006c4f50` (parameter to travelled distance) and `006c5060` (distance to parameter/overflow). The vehicle representation uses ten cumulative values, independently of the recovered eight-sample frontage cursor. It preserves float32 operation order, reverse direction, strict road-end comparisons, negative-distance overflow, flat intervals, degenerate tables and the original null-table endpoint result. All 256 native executions match both lookups and their travel-addition composition. A null table is explicit missing state; it is not silently replaced by a straight line.

`nativeLaneCurveSamples` translates complete `006c68e0`, including original `006243d0` cubic evaluation. It increments float32 parameter by the original 0.10000000149011612, clamps to one, measures ten consecutive 3D chords and accumulates their lengths in source order. It does not replace this with `i/10`, exact arc integration or the frontage sampler. All 192 original sampler executions match exactly, with no helper hooks. Synthetic capture cubics use the native structure-of-arrays layout (four X, four Y, four Z values). Coincident nonzero controls retain the original small floating-point residual rather than a guessed epsilon collapse.

The handler source receipt verifies direct calls from lane update `007339e0` through manager wrappers `006c6810`/`006c6860` to the two lookups, and from the Vehicle curve state to the table builder and original evaluator. Manager records have stride 0x50, table base at 0xa0 and count at 0x158. These are source bindings, not a live city trace. Curve tables should be cached by actual geometry when the traffic consumer is connected, not rebuilt every render frame.

These functions advance a cursor on a supplied original curve and return unapplied distance at its boundary. Selecting and entering another lane, intersection permission, route continuity, arrival, pose updates and trip creation remain required before ordinary city traffic can be enabled. No decorative agents, automatic network writes or substitute trips are introduced by this work.

## Bounded complete ordinary lane update

`nativeVehicleLaneMotion` composes the recovered speed integration and curve cursor in the original order for verified raw flags 0, 1, 2 and 3, valid ordinary path records, a positive entry stop countdown, an unexpired common record and no endpoint overflow. It takes already planned target/change values; it does not choose them or infer other flags. It returns the next lane parameter separately, preserving the native distinction between old and pending positions before the pose stage commits them.

All 128 complete `007339e0` executions match. Only `00728e30`, the agent-pool lookup, is supplied at a boundary; original timer/speed integration, distance-manager wrappers, distance conversion, stop clamp and lane-record write execute unchanged. Source cubics/tables are synthetic, not extracted live car journeys. Lifetime is an explicit common-record field at offset 0; elapsed time is at 0x58. No unavailable expiry/route callback is treated as successful.

The full lane comparison establishes a detail that separate helper tests could not prove: when raw flag bit 0 is set, speed at or below 0.5 is snapped to zero **after** speed/timer integration and **before** calculating travel. A nearly stopped vehicle can reset its stopped timers this step, reach zero, and only start counting stopped time next step. The JavaScript preserves that order. Zero-delta inner calls also retain native round-trip parameter rounding; the separate outer dispatcher decides whether an inner update occurs.

Unsupported flags, expired entry countdowns, lifetime expiry and endpoint overflow reject without changing caller state. These are explicit boundaries of the recovered subset, not invented stop-at-end behavior or a complete traffic adapter. Lane transitions, intersection controls, route state, pose commit, departures and pedestrians remain necessary before enabling moving agents in normal city play.

## Original lane choice and queue insertion

`nativeVehicleLaneChoice` translates complete `00720a60`. It retains the signed lane byte, twelve-row cache boundary, raw upcoming transition byte, original count comparisons, integer lane shift, conditional float32 proportional reduction and final 0..3 clamp. The callback profile values come from the original path/style/runtime-state records; static road type is not a substitute for the runtime path flags. Transition bytes and flag bit 3 are not labelled as guessed maneuvers. All 384 complete original executions match, including actual `0071e1e0` cached-path reads and no helper hooks. Unknown/default transition bytes and the last cache position do not demand unused profiles.

`nativeVehicleQueueInsertion` translates the state and insertion result of complete `007270f0`. It checks duplicate agent identity before path/scene effects, preserves raw flags, saves/restores the original scene-context backup and returns the exact five-word record to append. Raw uint32 words retain the original 20-byte copy, including floating-point bit patterns. It scans the destination queue without cloning it and allocates only the accepted record and small scene-change result. The owning queue performs the append; scene changes remain explicit work for the scene adapter.

All 256 native queue executions match with preallocated native vectors. `0083cba0` scene-context lookup and `00684a30` graphics notification are supplied boundaries, while native duplicate scanning, flag/context bookkeeping, copying and the insertion result execute unchanged. The allocation-growth fallback is not covered or claimed as ported. A duplicate returns before scene lookup or any state effects; path -1 clears only the native mask and does not invent a scene context.

## Original road handoff and additional-road traversal

`nativeVehicleRoadHandoff` translates the complete control/state flow of `0072e4e0`, using the recovered curve cursor and lane choice/queue adapters. It preserves entry-distance carry, lane/bias writes, route-data presence at 0xcc/0xd0, the raw angle field at 0x194, special-exit ordering, pending-record changes even when duplicate insertion fails, old-record removal only after successful insertion, and final flag mask 0xfefdfbff. Required callbacks are validated before changing caller-owned state. There are no default no-op route, scene or curve-transition adapters in the runtime.

The first 192 complete original handoff comparisons run the actual lane chooser, cached lookup, curve lookups and queue insertion. Route initialization/shift, curve release, special exit, additional-road traversal and scene work are explicit providers in that comparison. A second 192-case comparison also executes original `0072acd0` additional-road traversal, with only its curve-transition predicate/entry still supplied alongside the existing route/scene boundaries. The JavaScript composition of lane choice, queue insertion, road handoff and `nativeVehicleAdvanceFurther` matches all state, queues and callback order exactly.

Additional travel searches the cached route for the incoming encoded path, carries float32 remaining distance across later paths using their explicit native length values, preserves reverse direction, stops on the native negative-path result, and invokes the special curve provider when required. It does not infer a path length from a different sampling table. The normal later-road branch updates the queued record's parameter without overwriting the separate external pending cursor; the original treats those outputs differently. A 4,096-iteration browser guard throws instead of hanging on pathological route data; it is not a native route limit or a silently truncated route.

The source receipt verifies the direct call graph, twelve 4-byte route rows, 20-byte queue record, profile/style/state strides and raw field offsets. These are original algorithm translations over supplied state, not proof of current live journeys. Full route initialization/refresh and lookup beyond the twelve cached rows, scene ownership resolution, special curve construction, pose commit, agent creation, actual trips and pedestrians remain unfinished. No new timers, save writes, automatic network synchronization, test cars or decorative trips are registered into normal city play.

## Original route-cache shift, refill and extension control

`nativeVehicleShiftRouteCache` translates complete `007295e0`. The original searches future rows 1..11 for the incoming encoded path, deliberately excluding current row zero. It shifts all four bytes per cache row, preserves both raw metadata bytes, pads missing rows with `[-1,3,0]`, obtains the original route context and refills in order. A copied classification byte of 8 clears the local continuation byte. An absent future match resets and reinitializes; inactive paths also reinitialize. Once the cursor is exactly -1, only subsequent path words are cleared, preserving their metadata bytes.

All 256 complete isolated shift/refill comparisons match, with extension, context lookup and initialization supplied at explicit boundaries. Another 192 complete original road-handoff comparisons run the actual cache shift along with lane choice, additional-road traversal and queue insertion. The JavaScript composition refreshes the normalized cached-path aliases from the authoritative rows before later traversal; it does not retain a stale next-road identity.

`nativeVehicleExtendCache` translates complete `007289f0` control, using required providers for route selection, definition properties, path classification, entry-state changes and transition metadata. It preserves the conditional boolean property `0db613dd`, handler-specific control-byte behavior, first-row parameter choice, signed path-word truncation and special-path retry ordering. The retry clears the ordinary control bit rather than copying the selector's returned bit, does not repeat path entry, and still computes classification and transition metadata when the retry returns -1. The incoming continuation byte is not overwritten by the local property override. Entry callbacks can change the classification/control state before the retry decision.

All 320 complete original extension comparisons match. Original `0040b990` executes in the capture for direct and indirect property values; the JavaScript property provider supplies the normalized typed value rather than inventing native memory pointers. A further 192 complete comparisons compose actual original shifting and extension, matching every row, control byte and callback order against both JavaScript translations together. Inputs are synthetic native records and provider outputs, not captured live trips. Native instructions and private analysis tools are not included in the browser runtime.

The source receipt verifies the exact shift/extension call sites, route-context vtable binding, selector/classifier/entry bindings, property ID and byte offsets. Full route selection and context generation, initialization, special curves, scene ownership, pose commitment, agent departure/arrival and pedestrians still need implementation before normal-city traffic can be enabled. This work adds no traffic placeholder, automatic saves or synchronization timers and is not a claim that moving traffic is live.
