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

The executable's normal picker `007e2910` additionally queries a road/spline, clamps its parameter to approximately .001–.999, evaluates that geometry, offsets a query point toward one side, and then enumerates nearby lots. This projection, its spatial query, topology changes, input state transitions, rezone lifecycle and growth are **not implemented by the candidate selector**. It is deliberately not connected to the provisional playable brush.

## Differential verification

`tests/fixtures/native-zoning-selection.json` contains synthetic inputs and outputs from offline execution of the captured instructions, using Unicorn for internal analysis only. The spatial-query result, object resolution and transport interface are supplied stubs; the eligibility and nearest-candidate loop execute their original instructions. The browser code imports neither Unicorn nor executable bytes.

`tests/zoning-selection.test.js` compares the JavaScript implementation against 324 eligibility and 125 selection cases, including mask-word boundaries, out-of-range types, nonzero blocked bytes, mode differences, missing handles, equal-distance ties, float rounding and overflow. These tests establish the supplied-input contract, not full game fidelity or physical-controller behavior.

To regenerate with a private matching capture receipt, install Python's `unicorn` package in an analysis environment and run `python tools/verify_native_zoning_selection.py --receipt <private-capture-receipt.json>`. The verifier checks both source and captured-code hashes and never opens the game process. Ordinary `npm test` uses the synthetic fixture and needs no installation or private capture.
