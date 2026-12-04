# Utility shutdown maintenance (0.2.43)

Shutting down the original wind plant now removes its 40/hour base and 40/hour turbine maintenance from the city budget. Shutting down a tower removes its 100/hour charge. Reopening restores those amounts. Inspect shows the current amount. Power/water supply still uses the earlier provisional aggregate model; jobs, full lifecycle and complete native economy remain unfinished.

## Original program and reconstruction

The maintenance provider is `77612fd4`. Its creation entries are `5b8ee0b4` and `d50f02b8`; the on/off player entries are `aab0d089` and `30bdd166`. The complete eleven-rule closure includes expense-category updates, the optional expense-resource operation and the existing three-rule budget adjustment. The local `ExpensesFromMaintenance` resource is `fbf3e9d3`. Source declarations and Float mappings initialize its amount/capacity to 40, 40 and 100 for the wind base, turbine and tower.

All records come from installed main AEB `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Property selector 14 changes a global operation’s resource ID from the unit’s typed resource key. Across the full 28,441-rule library, all 228 selector-14 instructions fit a global slot, and 96 have no other possible resource table at that slot. All use identity-only selector fields. Combined with the maintenance category keys and operands, this supports the reconstructed global-key interpretation. It is structural evidence, not a current-executable trace. Selectors 11–13/15 and non-ID-only keys remain guarded.

The supported category keys are `0ad65f07`: Power `0f8cfc8e` and Water `60f5c80c`. The optional `0cec98ab` is absent on these three effective units. An explicitly complete key map preserves the compiled base resource when that property is absent; incomplete caller state fails. The retained resource `2ca33bdb` is a real declared and bootstrap-observed bin: amount 5,000, capacity 10,000. It is neither discarded nor changed to a zero identity. Open projections leave 5,040/5,100 there, closed projections return it to 5,000.

## Bounded live integration

`projectUtilityMaintenance` initializes the original maintenance declarations/mappings, uses the declared capacities and recorded bootstrap amounts for an isolated ledger, and executes the original creation, close and reopen continuations through the existing UnitRule interpreter. The mandatory plain UI event has an explicit recording receiver. No required field or branch is removed. Missing metadata, invalid resource keys, unsupported actions or incomplete chains fail.

This computes the local maintenance amount used by the live city budget. It is a bounded projection of these three unit types, **not the full live global economy or the native ordering of every on/off provider**. Its projected events are retained for verification and do not masquerade as a complete UI/event simulation. Native generation, transport delivery, map depletion, workforce side effects and the full lifecycle are not established by this update.

Six immutable projections are cached per loaded ruleset (three types, open/closed). They are not re-executed per tick or frame. Other buildings retain their existing maintenance model. Invalid maintenance data is checked before a switch, auto-demolition placement, treasury replacement or save restoration can partly mutate a city.

`recover_utility_maintenance.py`, invoked by the control extractor, retains the global-key census, bootstrap hash, exact declarations and original records in `utility-maintenance-source.json`. Runtime maintenance data rides the already-loaded `unit-controls.json`; forensic receipts are not fetched during play. The small maintenance and existing initializer modules load once. There are no new polling loops, region writes or independent city clocks.

## Existing tabs and pending work

`maintenancePolicy` versions the provisional/updated expense model in snapshots and cached journals. New saves send the matching policy once per batch. Older bodies without this flag retain legacy accounting so their original tick/treasury replay does not silently change. Current UI enables the updated policy for a fresh city view. Older pending journals and in-flight retry IDs are restored under their original policy, saved first, and upgraded once their outstanding draft is empty. If ticks arrive during a save, the remaining older draft keeps its policy until a later save/pause flushes it. No cached work is discarded or uploaded as an authoritative replacement state.

Normal online saves remain manual or optional every five minutes, off by default; confirmed offline work still syncs on reconnection. All existing Open/Protected permission and stale-revision checks remain on the backend.

## Verification

273 tests pass, including all original bindings, key-slot census, complete missing-key fallback, unchanged source records, original continuation execution, exact 40/40/100 → zero amounts, the retained 5,000 resource, legacy/native server replay, idempotency and staged failures. A normal mouse/inspector browser flow builds both utilities, closes them, sees 180/hour → zero, advances through an hour without maintenance loss, restores an old-format pending journal during an outage, saves that old draft unchanged and then saves the updated policy. Public cities are not modified for QA.
