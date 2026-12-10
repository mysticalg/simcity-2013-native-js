# Original walking Sim assets and rendering

The current installation contains the assets needed for an ordinary worker
pedestrian. No generic person or decorative journey is substituted.

The recovered worker branch `07a49947 → f0a4d812 → 978b279d` sends transport
`8e375d1c` through handler `e7565405`. The two related variants use transports
`8e375d1f` and `8e375d1e`. Their installed visual definitions resolve original
appearance tables `acccd1d5/6/7` and common crowd class `22706efa`.

Current-executable evidence:

- Registration `00635354 → 0074a630 → 00749fb0`, vtable `00d26db4`.
- Appearance loading `00780e00`, ordinary Sim scene type `0d897504` in
  `0068ae40`, and complete body/head selection `0077f050`.
- The targeted runtime capture supplied `00e03560 = 0.010000000707805157`
  (`0bd7233c`). It is reused from `vehicle-render-runtime.js`; the catalogue
  retains the same receipt and source hashes. An older build's rounded value
  is not used.
- `007ee510` reads the original crowd class and its 29 part records.
  `0082fb10` also constructs the native 23-model table by mapping body parts
  0–8 to `index/3` and head parts 9–28 to `index-6`.

`recover_pedestrian_assets.py` bundles those 29 references as 23 original
models, three complete 24-joint body rigs, their original clips, 44 embedded
source/normal rasters, and two 256×32 palettes. All eight App render resources
in groups `40212001/40212011`, instances 0–3, reference body palette
`69c94c5d` and clothes palette `14c5f13f` at offsets 74068 and 74092.
Resource and conversion SHA-256 receipts are in `assets/pedestrians/source.json`.

Raster section order varies among the original models. Recovery pins the six
shared payload identities and rejects unknown payloads. It does not assume the
last texture is the source image. The two source-only head models have no
embedded normal image. Mesh UVs retain their original negative V values;
source/normal textures repeat, while palette textures clamp. Skeleton names
are case-sensitive. The real `Male_Head` joint is used, with no bone fallback.

`nativeSelectPedestrianAppearance` preserves the original range selection,
stable random-bit fields, strict Float32 idle predicate, body/head mask,
packed skin/outfit bytes and scale arithmetic. All 640 complete original
instruction executions match. The reference includes the captured predicate,
strict boundary cases, direct and range-based rows, zero options and the
source's original bounds guards.

`OriginalPedestrianRenderer` in `src/pedestrian-renderer.js` exposes:

- `group`, `update(state, camera, animationClock)`, `clear()` and `dispose()`.
- Constructor options `assetUrl`, `onChange`, `onError` and a bounded instance
  capacity. Empty output does not fetch assets.
- `state.outputs` records `{id, matrix, modelFlag, simInfo}`. `matrix` must be
  the complete already-owned native scene transform, including selected scale;
  `modelFlag` and `simInfo` are the original selector's display outputs. The
  renderer creates neither actor identities nor simulation journeys.
- `selection(transportId, frame)` after loading binds the recovered option
  table and the captured predicate for an owner with genuine velocity, stable
  random bits and native instance scale.

The renderer batches the actual animated body and rigid head meshes. A head
inherits its actor's orientation and follows the animated joint's position;
it does not inherit the joint's local rotation. Original palette lookup uses
the shader's source R/AO, G/palette row and alpha, followed by the original
skin/clothes blend. Source clips and shared part times drive the skin poses.

This first consumer renders the native-supported composite model path. The
ordinary game's camera-facing, 8-angle impostor atlas stage remains separate;
it is not claimed as implemented by drawing these meshes. Three.js supplies
lighting, GPU instancing and quaternion interpolation. Those are browser
presentation adaptations, not bit-exact native lighting or interpolation
comparisons. The visual clock remains separate from canonical simulation saves.

Focused tests verify all recovery hashes, supported references, rig/clip/skin
integrity, varying raster order, appearance selection and the exact idle
boundary. Controlled WebGL checks render real source parts with explicit
caller-owned matrices and masks, observe changed walking pixels and confirm
retirement with no city writes. They are not evidence that ordinary city
pedestrian scheduling, routing, arrival or durable actor replay is complete.
# Worker departure integration

`worker-pedestrian-departures.js` executes the original W1 pedestrian records
`978b279d/e/f`, preserving transport `8e375d1c`, handler `e7565405`, all
local/global resource operations, source property batch limits, actual declared
transaction inventory and original generation/send queue semantics. It shares
the native combined-action executor with the car records; the fixed family table
rejects cross-family substitutions. Success continues to `c8d1eeea/count1`,
failure to `616feaa6/count1`. A failed reachability test does not consume workers.
The three records match 36 complete captured `006201e0/0061e6f0` executions,
including the unhooked original generation allocator, carried-bin arithmetic
and transaction-send queue. Reachability, source inventories and bounded
record storage are explicit providers in that comparison.

`pedestrian-route-weights.js` translates complete `0083bac0`: copy actual
`graph.pathLengths` into both directional cost vectors using the first vector's
logical count. It does not invent a congestion formula, resize storage or fill
absent paths. Sixty-four complete original executions cover empty, unrolled,
remainder and untouched-tail behavior.

`0083ffd0/0089ec70` are genuinely shared common startup (both handlers use
the same false age predicate), while pedestrian `+88` calls `00742ef0`, ensures
its own actor-table record, then calls common actor-attribute initialization
`0083c760`. Walker frame `0074eea0` dispatches separate private/public movement
kernels. Neither a car motion adapter nor an authored test route is used as
production pedestrian behavior.

The derived actor payload/startup is now in `pedestrian-actor-state.js`:
`737560` constructor, `73b4a0` reset and `742ef0` preparation. The shared
`83c760` attribute initializer reaches the actual walker reset virtual. Its
128 complete original constructor/reset comparisons preserve unwritten fields,
including the indeterminate curve bytes in the native reset's stack temporary.
Runtime inputs come from the exact 28-byte targeted actor receipt and 32-byte
targeted width/pose receipt, admitted by `recover_pedestrian_runtime.py` into
`assets/traffic/pedestrian-runtime.json` and `pedestrian-runtime.js`. Both
receipt hashes, UTC times and PIDs are retained. No constructor constants are
borrowed from a different handler because their captured values happen to match.

`pedestrian-scene-frame.js` implements the actual walker `+124` owner `73da40`
for an existing actor and non-null appearance frame, matching 320 complete
original executions. It shares the original assignment/basis/rotation math
with cars, then applies the walker's distinct actor `+64` scaling before world
translation. The common `83c260` appearance-list traversal uses this walker
frame callback. Missing actors, null appearance fallback and the special
`40000000` notification path remain explicit unsupported boundaries.

`pedestrian-velocity.js` and `pedestrian-steering.js` match 512 complete original
executions each of `73d280` and `73a430`, including SSE stores, minimum delta,
direction-dependent force caps and special flags. They consume the actual
upstream steering forces; they do not manufacture a destination direction.
`pedestrian-curve.js` matches 512 complete `737ef0` evaluations, preserving its
own point/derivative accumulation order and endpoint extrapolation rather than
substituting an existing road sampler with different Float rounding.

`pedestrian-path-dimensions.js` translates `73f9e0`, `73ac30`, `73fb50` and
`73fc40`: actual public/private style registration, the private canonical
`ownerType` cache, authored offsets, finalized road-width fallbacks and the
captured lateral span. Width/offset behavior matches 384 complete native cases.
The style identity must share the city's persisted 154-kind road mapping.
`pedestrian-queue-pose.js` matches 384 complete `741e40` executions, including
the actual cubic, tangent fallback, stop-target heading, private unit frame and
previous-cursor commit. Width/offset and unit resolution are explicit source
interfaces in that comparison. It updates existing common/queue state only.

These validated consumers do not yet establish a live-city walker journey.
The remaining connection is the real waiting/admission, route-force and
path-transition/arrival sequence, followed by a production `pedestrianScene()`
producer over its genuinely registered appearance lists. No test actor,
authored preview path or decorative crowd is admitted as a city worker.
