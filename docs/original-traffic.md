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
