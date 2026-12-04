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

The caller clamps the supplied hit parameter to float .001–.999, constructs the lateral direction, chooses its sign with the cursor's dot product, and offsets by `(+0c field + 1) * ±.5` along the normalized lateral vector. In a straight synthetic road with field +0c=12, the two side-query coordinates are 6.5 units from its centerline. A cursor exactly on that line takes the positive-dot branch. The source field remains named `field0c`: its connection to an installed property declaration is not yet independently recovered.

The native road-hit call uses radius 96 and flags 0,0,1. This first road-hit search is still supplied to the reconstruction; the original nearest-spline search, path filtering and spatial index are not replaced by a straight-line approximation. The following parcel-query record consumes X/Y; its third word is an integer sentinel, not a world-space Z coordinate. Degenerate/vertical curves can produce nonfinite projections in the original instructions. The JavaScript implementation returns null in that case, avoiding a nonsensical query without inventing a different road or perpendicular.

Road topology changes, frontage parcel generation, drag state transitions, rezone lifecycle and growth remain unfinished. Reconstructing the projection does not establish a working original zoning tool.

## Differential verification

`tests/fixtures/native-zoning-selection.json` contains synthetic inputs and outputs from offline execution of the captured instructions, using Unicorn for internal analysis only. The spatial-query result, object resolution and transport interface are supplied stubs; the eligibility and nearest-candidate loop execute their original instructions. The browser code imports neither Unicorn nor executable bytes.

`tests/zoning-selection.test.js` compares the JavaScript implementation against 324 eligibility and 125 selection cases, including mask-word boundaries, out-of-range types, nonzero blocked bytes, mode differences, missing handles, equal-distance ties, float rounding and overflow. These tests establish the supplied-input contract, not full game fidelity or physical-controller behavior.

To regenerate with a private matching capture receipt, install Python's `unicorn` package in an analysis environment and run `python tools/verify_native_zoning_selection.py --receipt <private-capture-receipt.json>`. The verifier checks both source and captured-code hashes and never opens the game process. Ordinary `npm test` uses the synthetic fixture and needs no installation or private capture.

`tests/fixtures/native-zoning-projection.json` contains 183 additional cases from original projection and frame instructions, with explicit road-hit/parameter, curve retrieval, property lookup and spatial-query stubs. They cover straight, curved, sloped, reversed-side, endpoint-clamped, zero-length and vertical geometry. `tests/zoning-road-projection.test.js` compares all frame components and projected X/Y values exactly, with an explicit null result for the original's nonfinite projection cases. Regenerate with `python tools/verify_native_zoning_projection.py --receipt <private-capture-receipt.json>`; the optional `--dump` argument locates a relocated private capture.
