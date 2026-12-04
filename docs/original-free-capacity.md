# Original free-capacity operands

Version 0.2.22 supports the original signed input/zero output form as a free-capacity predicate. It checks available space without adding resources. This removes another interpreter boundary in the original arrival and building rules; it does not dispatch vehicles or replace the city's provisional labour model.

## Literal source and compiled bytes

The installed readable Paris script `SimCityDLCParis-Scripts_257365692.package`, AEC instance `2fb4aff8`, contains `PoliceLot_SyncFrenchPatrolCarOnCreate` with `maxApplyCount`, `local Police free 1` and `local FrenchPatrolCar in 1`. The complete two-operand table matches rule `44e229a5` at byte offset 1709 in installed `SimCityDLCParis-Scripts_276985846.package`:

| Resource | Input | Output |
| --- | ---: | ---: |
| Police `1159ecd7` | -1 | 0 |
| FrenchPatrolCar `b67b1f5b` | 1 | 0 |

Both min/max application fields are zero; no artificial iteration cap is introduced. `tools/recover_free_capacity.py` verifies the literal commands, full operand table and unsupported-action boundary, retaining source hashes and offsets in `assets/rules/free-capacity-source.json`. Byte-exact fixtures retain the complete 144-byte compiled record and 24-byte little-endian signed operand table. Different installed source/compiled revisions are accepted only for this exact matching table, not assumed globally equivalent.

## Bounded execution contract

For supported `input = -N, output = 0`, `countBinRule` bounds applications by `floor((capacity - amount) / N)`, clamped to zero for full/over-capacity bins. Other resource operations, minApply and positive maxApply can further restrict that count. The update consumes only nonnegative inputs, so a free-capacity operand contributes zero change. With Police amount 2/capacity 5 and seven FrenchPatrolCar resources, the original rule can apply three times: Police stays at 2 while FrenchPatrolCar falls to 4. Subtracting the negative input would incorrectly create three Police resources.

The literal command establishes the signed free-capacity encoding. The non-mutating predicate/update interpretation is consistent with the available engine reference's signed clamping instructions, but has not been measured in the current installed executable. General N arithmetic extends the encoding to the -2/-6 values observed in the main library. This distinction is retained in the source receipt; tests establish the implemented bounded contract, not independent native runtime parity.

The main library census found 843 negative-input operations across 809 UnitRules: 835 use -1, seven use -2 and one uses -6. Every observed case has zero output. Mixed negative-input/nonzero-output variants and `INT_MIN` remain rejected before writes. Existing positive-input arithmetic and negative-output exclusive-range predicates retain their earlier behavior.

## Worker-arrival integration boundary

Main-library worker-arrival rule `b0e0efca` checks resource `5378d6f9` with input -1/output zero, then chooses `6273d02f` on success or `2ae72b05` on failure. The recovered commercial unit `87ed3af0-5a52743f` initializes that bin to amount zero/capacity 40. Explicit execution now passes the original free-slot check without increasing the amount. Filling the bin to 40 selects the original failure branch and leaves it full. Subsequent records still require their original event, transaction, property and lifecycle behavior; no gate is deleted to make an entire arrival appear implemented.

Tests cover exact fixture bytes, original unlimited-rule application bounds, no invented resources, full/empty/over-capacity cases, all observed signed magnitudes, min/max limits, signed-boundary guards and the intact worker-arrival gate against recovered initialized bins. Hosted diagnostics explicitly load the small source fixture after verifying ordinary play did not request it. The shared arithmetic adds no timer, network synchronization, per-frame work or automatic city saves. Save remains manual or optional five-minute autosave.
