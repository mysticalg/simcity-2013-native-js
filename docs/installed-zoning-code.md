# Installed zoning code evidence

The running installed game made its protected code available for read-only inspection on 4 December 2026. Source executable version: 10.3.4.0, SHA-256 `4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35`. The captured main-module `.text` has SHA-256 `d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39`. The private code capture remains outside this repository. No game installation or process memory was modified.

This is analysis of recovered instructions, not a trace proving every branch was exercised in the running city. The loaded original city was visible, but the UI helper remained at a lower Windows integrity level and its zoning shortcut did not visibly activate. Direct drag comparison has therefore not been completed.

## Factory and property loading

At module base `00400000`, factory `008a4970` compares action `6fe8d729` at `008a4acf`, allocates `0xbc0` bytes and calls zoning constructor `007e3d50`. That constructor installs primary vtable `00d29fd4`; its property loader is `007e2330`, and its update handler is `007e4190`.

The loader reads `09433d98` into tool offset `+aa8`, and `09769ccd` into `+ad4`. It initializes float fields `+acc` and `+ad0` to 24 and 48, then reads property **0dbb7cb2 twice**, at `007e2453` and `007e2499`, into those respective fields. This code does not justify treating 0dbb7cb3 as the second live dimension or assigning either field to a grown building footprint.

The four unsigned audio event properties load into `+ad8`, `+adc`, `+ae0`, `+ae4`. Calls into the audio interface appear on action start (`007e4518`), changed selection (`007e3927`), eligible hover change while idle (`007e45ae`), and a nonempty commit (`007e3c3a`). This identifies call sites and conditions; random/sequence-container playback and all audio lifecycle semantics remain unfinished.

## Candidate selection implemented in JavaScript

`src/zoning-selection.js` reconstructs the eligibility function `007e25c0` and the nearest-candidate loop in `007e2c90`. Inputs are explicit native-style records and an already supplied spatial-query result, preserving its order.

- The byte at candidate `+e8` must be zero. Helper `0085cf20` returns that byte directly.
- Except in tool mode 1, the signed field at candidate `+10` must equal -1. Its full object meaning remains unresolved; it is named `field10`, not interpreted as a usable road connection.
- The path-type value must be below 256 and pass the eight-word mask at tool `+b64`. Mode 1 skips the sentinel restriction, **not** the mask.
- Candidate center `+ec/+f0` is compared to the query point with single-precision subtraction, products and sum. Only strictly smaller squared distances replace the current result; the first candidate wins a tie. The initial bound is maximum finite float, not an invented zoning radius. Unresolved handles are skipped.

The executable's normal picker `007e2910` additionally queries a road/spline, clamps its parameter to approximately .001–.999, evaluates that geometry, offsets a query point toward one side, and then enumerates nearby lots. These operations are separate from candidate selection. Neither component is connected to the provisional playable brush.

## Original road-side projection

`src/zoning-road-projection.js` reconstructs cubic evaluation `00624b10`, frame construction `006262b0`, and the road-side offset in `007e2910`. Curve inputs are four original-style XYZ controls, converted to single precision. The engine's operation order differs between the X and Y/Z rows; preserving it is necessary for an exact numeric match. Its frame normalization also includes the original float epsilon, rather than replacing it with a generic curve-library tangent.

The caller clamps the supplied hit parameter to float .001–.999, constructs the lateral direction, chooses its sign with the cursor's dot product, and offsets by `(+0c field + 1) * ±.5` along the normalized lateral vector. In a straight synthetic road with field +0c=12, the two side-query coordinates are 6.5 units from its centerline. A cursor exactly on that line takes the positive-dot branch. The source field is kept named `field0c` in the supplied-input API. Loader instructions `00609bfc`–`00609c19` independently identify it as typed float property **09e6794c**, with a loader fallback of 1. The installed simulation path resources in group 40e0c400 resolve to 24 for low/medium/high streets and 48 for the three recovered avenues. These are simulation properties in the scripts package, distinct from graphics-only path records in group 40e1c400 and ribbon-derived render widths. The geometry caller's separate property-read fallback is 25; the two fallback contexts must not be conflated.

The native road-hit call uses radius 96 and flags 0,0,1. This first road-hit search is still supplied to the reconstruction; the original nearest-spline search, path filtering and spatial index are not replaced by a straight-line approximation. The following parcel-query record consumes X/Y; its third word is an integer sentinel, not a world-space Z coordinate. Degenerate/vertical curves can produce nonfinite projections in the original instructions. The JavaScript implementation returns null in that case, avoiding a nonsensical query without inventing a different road or perpendicular.

Road topology changes, frontage parcel generation, drag state transitions, rezone lifecycle and growth remain unfinished. Reconstructing the projection does not establish a working original zoning tool.

## Frontage-to-command range assembly

The tool commit routine `007e3060` calls `006efe10` for selected MetaLots, or `006eff40` in its alternate selection mode. Both collect references to 0x108-byte zoning records and call `006ef540`. That assembler groups records by their signed first word, sorts each group by float `+a0` with the record address as a tie break, and constructs 16-byte command rows from the group key, first `+a0`, final `+a4`, and raw `+10` value.

`src/zoning-intervals.js` reconstructs this range assembly using explicit live record identities: low 32 bits are the signed pool index, high 32 bits the generation. The next-record link at `+8c/+90` must resolve to the exact following selected record, and the two `+10` zone-resource values must agree before a range continues. The API calls this unsigned value `zoneId`, with ffffffff for unzoned. It is **not an array index**; high-bit residential ID c51657e5 must be preserved. Consequently, numeric gaps can stay within one explicitly linked range, while overlapping coordinates do not join disconnected records. Road-part and zone boundaries split commands; duplicate selections are retained as in the prepared native loop. The module keeps the selected record IDs as additional browser-side provenance.

The caller supplies a live pool and complete links; stale handles cannot resolve by their index alone. A pool with two active generations at the same index is rejected. This is command-range construction, not original parcel generation, lifecycle execution, a binary save format, or a replacement painting UI. It is not connected to the provisional live brush.

## Road parcel geometry reconstructed

A second read-only inspection retrieved bounded compiler class-name fields identified through validated read-only RTTI locators. It did not capture heap memory or a raw runtime data section. The loaded names identify `SC::cZoningSplineGeoHelperFuncObj` at vtable `00d25e68`, `SC::cZoningGame` at `00d25f2c`, and `SC::cLotBasedZoneHandler` at `00d2a1a8`. These map the installed version directly instead of assuming the older reference documents' function addresses still apply.

The spline helper's method `00860390` allocates a 0x4c-byte parcel record, initializes its placed-lot handle to -1/-1, writes four corner references through `00862570`, and sets its mask/owner fields. Its vertex creation/update methods are `00860330`/`0085f7b0`. Caller `006dc8e0` reads typed float property `09e6794c`, collects curve data, and passes width, bounds, callback and a 128-unit parameter into geometry routine `0085f9e0`. That routine offsets copies of the cubic chain, estimates lengths, evaluates curves, and emits/updates quad and vertex callbacks. Its curve-offset helper is `006251e0` and its recursive length helper is `00625e90`.

`src/zoning-curves.js` implements the original half-split, recursive length-bound algorithm and planar control-polygon offset. `src/zoning-geometry.js` reconstructs the adaptive quad builder: the two offset curve copies, 0.2-unit endpoint insets, eight-unit minimum segment distance, curvature/deviation checks, 128-unit caller span, four-corner world-bounds filtering, and reuse of the existing ending vertices on straight stretches. It returns mesh data and does not allocate original game objects. These are road-footprint parcels; paintable frontage records and building footprints are separate layers and must not be replaced by this mesh.

The private geometry harness executes the recovered geometry and math instructions with supplied allocation, memory-copy and callback interfaces. Callback releases are recorded without assuming the original pool's complete reference-count/lifecycle semantics. The JavaScript implements the recovered algorithm, not an instruction interpreter. The offset helper uses portable full-precision reciprocal-square-root normalization; native RSQRTSS is approximate and its exact CPU-specific error is not reproduced. Tests matching the offline instruction engine therefore do not establish bit-for-bit output on every original CPU. Invalid nonfinite offsets and nonconvergent/out-of-bounds refinement fail explicitly instead of passing corrupt geometry into the city.

## Loaded-city field verification

A later bounded read-only sample inspected typed cZoningGame pool metadata, selected lot records, and parcel-corner coordinates in the already loaded original city. Pool metadata remained unchanged during the sample. The private observations are retained in task work only, not bundled with the browser game or this repository.

The sample distinguishes 0x4c road parcel strips from 0x108 frontage records. On the sampled road, frontage centers run roughly eight units apart along its edge, with outward bounds extending 128 units. Field +a0/+a4 holds consecutive parameter ranges, and +84/+8c links the previous/next frontage record. All 128 sampled +94 handles matched their own record identities; they were not zone resource IDs. Field +10 instead contained ffffffff, industrial 1c8b3668 or residential c51657e5, matching installed tool targets. Earlier guesses that +10 was a zone array index or +94 the zone resource were corrected before integration. The older generic `zone-frontage.js` supplied-topology primitive must not be populated with those incorrect field mappings. The +14 region also must not be assumed to contain a simple six-float bounding box; the sample contradicts that interpretation.

The live city's data is observational evidence, not a complete lifecycle trace. Road-to-frontage generation, stable corner/lot identity allocation, paint/unzone commands, input state, growth and persistence integration remain unfinished. The playable brush is still provisional.

## Differential verification

`tests/fixtures/native-zoning-selection.json` contains synthetic inputs and outputs from offline execution of the captured instructions, using Unicorn for internal analysis only. The spatial-query result, object resolution and transport interface are supplied stubs; the eligibility and nearest-candidate loop execute their original instructions. The browser code imports neither Unicorn nor executable bytes.

`tests/zoning-selection.test.js` compares the JavaScript implementation against 324 eligibility and 125 selection cases, including mask-word boundaries, out-of-range types, nonzero blocked bytes, mode differences, missing handles, equal-distance ties, float rounding and overflow. These tests establish the supplied-input contract, not full game fidelity or physical-controller behavior.

To regenerate with a private matching capture receipt, install Python's `unicorn` package in an analysis environment and run `python tools/verify_native_zoning_selection.py --receipt <private-capture-receipt.json>`. The verifier checks both source and captured-code hashes and never opens the game process. Ordinary `npm test` uses the synthetic fixture and needs no installation or private capture.

`tests/fixtures/native-zoning-projection.json` contains 183 additional cases from original projection and frame instructions, with explicit road-hit/parameter, curve retrieval, property lookup and spatial-query stubs. They cover straight, curved, sloped, reversed-side, endpoint-clamped, zero-length and vertical geometry. `tests/zoning-road-projection.test.js` compares all frame components and projected X/Y values exactly, with an explicit null result for the original's nonfinite projection cases. Regenerate with `python tools/verify_native_zoning_projection.py --receipt <private-capture-receipt.json>`; the optional `--dump` argument locates a relocated private capture.

`tests/fixtures/native-zoning-intervals.json` contains 113 cases from original comparators `006d8350`/`006d8310` and the prepared per-road merge block `006ef7c3`–`006ef9a9`. Group/output allocation, the live record pool and invalid-handle sentinel are supplied by the harness; no original lifecycle is executed. Tests compare the resulting command rows for chains, missing/stale links, road/zone splits, actual zone resource IDs, float ties, overlaps, numeric gaps, reversed intervals and duplicate selections. Regenerate with `python tools/verify_native_zoning_intervals.py --receipt <private-capture-receipt.json>`.

`tests/fixtures/native-zoning-curves.json` contains 105 original-instruction cases for half-splits, stored length estimates/errors, recursive lengths and offsets. `tests/fixtures/native-zoning-geometry.json` contains 81 complete geometry-routine cases, including short/long roads, slopes, curves, multi-part chains (including the native four-at-a-time advancement path), closed loops, zero-length parts, bounds and reversed orientation. Tests compare vertices and quad connectivity exactly against the instruction-engine output, within the numeric/lifecycle limits described above. Regenerate with `tools/verify_native_zoning_curves.py` or `tools/verify_native_zoning_geometry.py`, each taking `--receipt <private-capture-receipt.json>`.
