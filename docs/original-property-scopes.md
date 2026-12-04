# Original map/global resource-property selectors

Version 0.2.27 extends the resource-property specializer with selector 9 (map) and 10 (global), retaining only the previously established output-only and equal-input/output modes. This is a structural reconstruction from installed data, not a new current-executable trace. The original turbine's three-rule production/accounting sequence can now execute explicitly; automatic generation, delivery, animation and full city simulation remain incomplete.

## Evidence and inference

`tools/recover_property_scopes.py` inspects every property operation in all 28,441 main-library UnitRules. It tests each operand slot against all four decoded resource tables. Every selector fits the proposed table; the following instructions have only one possible table at their slot:

| Selector | Proposed resource table | All operations | Uniquely possible table |
| --- | --- | ---: | ---: |
| 7 | local | 685 | 467 |
| 8 | nearby/agent/connected table | 200 | 77 |
| 9 | map | 77 | 74 |
| 10 | global | 620 | 406 |

The available engine reference already identifies 7/local and 8/nearby. The complete slot census and table order strongly support 9/map and 10/global, with no mismatching slots. That association is an inference from the installed serialized structure. Tests do not turn it into proof of the current executable's implementation. It should be revisited if stronger engine evidence contradicts it.

`assets/rules/property-scopes-source.json` retains each inspected instruction's rule ID, property byte offset, slot, operand mode and candidate-table mask, plus exact original example records and the main AEB hash. The recovery rejects stale input profiles: original resource-property receipts are rehashed against the present installation, the full global-declaration package hash must match, and the wind library/Float map must agree. Source files are read-only.

The 620 global-selector operations include 206 input-only mode-0 and 15 mode-4 instructions that remain unsupported. Selector recovery does not establish those operand semantics. Key-property selectors 14/15, fractional/out-of-range conversions, nonzero auxiliary data and unknown selectors remain guarded. Complete missing Float state preserves the base operand; incomplete caller state fails.

Map-only example `685099ad` makes selector 9 unambiguous, but its full original record also has raw flags `18` hex and key selector 15. A test isolates its resource-property instruction to verify substitution; the intact map action still fails. No pollution raster, radius or spatial map handler is invented. Global-only example `6cfdf716` specializes a non-consuming simoleon condition from Unit Float `0a8a41da`. Boundary tests use that original Float and treasury capacity; this is not a recovered complete plop-eligibility binding.

## Original turbine production sequence

The unchanged original chain is `c06ee7f8 → e6972b5a → e6972b5b`:

1. `c06ee7f8` checks local wind and produces into `PowerToTransmit` (`757068cf`), using original Float `0d2febc0=40`.
2. `e6972b5a` specializes its global threshold from Float `0afb9883=2`, replacing base `(8,8)` with `(2,2)`. Dynamic reads copy the transmit amount into local and global `PowerProduction` (`3eb59739`) output operands. The selected original global counter `71e5d7ad` has observed amount/capacity 1440, so native bin arithmetic permits 720 applications. The installed UI independently identifies `PowerProduction`.
3. `e6972b5b` consumes the remaining transmit amount and terminates.

With explicit wind amount four, the chain applies `[1,720,40]`, leaves wind unchanged, adds 28,800 to both production bins and clears the transmit bin. Wind three produces zero; wind eight produces 57,600 through two first-rule applications. These are original integer resource amounts, without an unverified conversion to MW or a claim about current-executable measurements.

Tests also explicitly invoke the original reset `f148ba4c` and wind adjustment `4456e083`, then the separate production root. A second reset removes the previous local/global production contribution before repeating it, leaving 28,800 rather than double-counting. These are separate explicit invocations, not a rewritten continuation: the adjustment still returns its original `5b81899c`, and the actual agent/animation gate remains mandatory. No root event is scheduled or gate bypassed in city gameplay.

The compact example contains six original local bins and three global bins, with declared capacities, observed amounts and input-file hashes. Tests compare it against full resource initialization and global selection. Browser checks use these explicit bundled fixtures without claiming a city or saving them. Ordinary play does not request the larger evidence document. The already-loaded specializer adds no module request, timer, per-frame work, region polling or save state. Manual Save and optional five-minute autosave remain unchanged.

## Current maintenance update

Version 0.2.43 implements the bounded global-resource-key selector 14 and derives utility maintenance from the original creation/close/reopen program. Closed wind/tower maintenance now stops under the current policy; older pending work retains its prior costing until saved. This supersedes the earlier unsupported-selector/unchanged-charge notes above. Full lifecycle, other player-command providers, jobs and global simulation remain incomplete. [Evidence and boundaries](utility-maintenance.md).
