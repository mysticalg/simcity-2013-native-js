# Original single-link resource execution

Version 0.2.24 adds a bounded connected-unit resource context to the native interpreter. Original turbine contribution accounting can now run against the recovered plant–turbine connection. This is an explicitly invoked simulation step, not a replacement for the live city's provisional power model or a completed module/traffic scheduler.

## Original scope selector

`tools/recover_connected_scope.py` matches sixteen complete literal `connected` operand tables from installed `HeroesAndVillains-Scripts_257365692.package` to compiled records in `HeroesAndVillains-Scripts_277156632.package`. The isolated selector is `80000000`; its decoded second resource table is the same serialized table previously labelled `scopes.nearby`. Literal `in`, `out` and `atLeast` commands match their resource identities and signed operands. Each match retains its AEC TGI/hash/line and full compiled record in `assets/rules/connected-scope-source.json`. Different installed revisions are accepted only for the explicitly matched tables, not assumed entirely equivalent.

This selector is distinct from transaction/agent mode `02000000` and ordinary nearby mode zero. The interpreter resolves it to `context.connected`, including dynamic reads that reference that table. Changes identify the actual scope as `connected`. Mixed selectors and unknown action flags remain unsupported.

## Explicit topology, no proximity fallback

`singleConnectedUnitContext` accepts a source node with exactly one connected target. Both must have independent resource inventories, distinct node identities and one reciprocal target→source reference. Execution verifies that the context still references those same inventories. Missing, duplicate, nonreciprocal, replaced or aliased state fails before resource writes. A parent pointer, child list or nearby road does not establish a connection.

The recovered `createNativeUnitTree` already gives wind plant `b5923139` and its preplaced turbine `d552c1f3` independent initialized inventories and reciprocal references, from the original deterministic `connected=true` secondary declaration. They now supply the execution context directly. The helper creates no flags, initializer events, active-state transitions, sink-capacity notifications or scheduling state.

Only one source-side link is supported. A target can have other reciprocal links, but this source must resolve to one unambiguous target. Native multi-target traversal, aggregation, update order and all active-unit selection details remain unverified and guarded. The source selector and constructor topology are recovered; current-executable runtime equivalence of this bounded dispatch adapter has not been measured.

## Original turbine peak accounting

Main-library rule `61f012d8`, compiled byte offset 1011545, uses the source turbine's `PowerToTransmit` resource `757068cf` and `PeakPower` resource `4563d883`. Both identities are independently confirmed by constants in installed UI resource `67771f5c:40464200:7ccc548c`, with its payload hash retained in the source receipt. Its dynamic substitutions preserve the current output, replace the local previous amount and apply the same old→new difference to the connected plant's contribution bin. Its original threshold requires current output to be at least the previous contribution.

Tests explicitly invoke original production leaf `c06ee7f8` with its recovered Float amount and a supplied wind-input fixture, producing 40 locally. That leaf returns its actual continuation `e6972b5a`; the test does **not** redirect it into the accounting rule. A separate explicit invocation of `61f012d8` updates both turbine previous contribution and plant contribution from zero to 40, returning `d9cfc06e`. Repeating it leaves the plant at 40. Supplying current output 60 replaces the prior contribution with 60; it does not add another 60. Supplying 20 while previous is 60 fails the original threshold and leaves both contribution amounts unchanged. This preserves the record’s peak-tracking behavior; peak reset/removal rules remain separate unfinished work. A peak is not relabelled as instantaneous supply.

The constructor test uses all 161 plant and 51 turbine bins with original declarations/property initialization. The source receipt also includes a compact projection of the two selected bins for each unit. Projection is allowed only because those resources have no property mappings; declaration maxima and initial amounts are checked against the full JavaScript initializer. This lets browser diagnostics exercise the accounting rule without downloading the full initialization graph. It remains a selected explicit fixture, not a complete initialized/active native city.

The continuation's remaining property/global-budget specialization, upstream wind/agent tests, automatic event dispatch, editable module placement, delivery and turbine animation controller are not bypassed. Normal play continues using its stated provisional utility calculations.

## Verification and runtime cost

Tests cover literal selector matches, original source receipts, linked cost-resource copying with an unrelated nearby inventory, the real source wind tree, replacement/idempotence, the original decrease failure, absent/duplicate/nonreciprocal links, inventory substitution/alias rejection and continued rejection of mixed flags and the unfinished continuation. Existing unit, global, budget, save and controller tests also remain required.

The context helper lives in the already-loaded UnitRule module and is invoked only for explicit connected rules. It adds no module or evidence downloads to normal play, no global simulation loop, no per-frame connection traversal, no network synchronization or automatic city save. Manual Save and optional five-minute autosave remain unchanged. Hosted diagnostics explicitly load the small evidence document and report that fixture separately from ordinary gameplay.
