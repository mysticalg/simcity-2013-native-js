# Original construction affordability and debit (0.2.42)

The live placement path now runs original affordability rule `6cfdf716` for the nineteen recovered paid/free civic, utility and module definitions that register it. Six of those definitions also register original debit `d79e57a5` on their creation event; only those six use that native debit. They include the small turbine and five civic/module definitions. The base wind plant and water tower do not register that debit and keep their existing base-tool charging adapter. Prices are unchanged: a wind assembly remains 3,000 base plus 5,000 turbine, charged once in total.

## Source and interpretation

Both unchanged records come from installed main AEB `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Gate offset is 321461; debit offset is 321749. Each has one global Simoleons operation, base `(0,0)`, and one property instruction for construction-cost Float `0a8a41da`, selector 10, slot zero. The gate uses operand mode 2 (equal input/output, nonconsuming); the creation-bound debit uses mode 0 (input only). The debit has min/max one and terminates. The gate has min zero/max one and terminates. Neither has an event, agent test, transport, connection or additional action to remove.

The mode-0 association is an inference from that matched resource/property/event binding and the contrasting gate. It is not a new trace from the installed executable. The resource-table selector association for 10/global retains the earlier complete-slot-census evidence. Fractional, negative and overflowing property conversions remain unsupported. Runtime Float specialization preserves Float32 arithmetic, caller completeness checks and the compiled source. Missing fields in explicitly complete Float state retain the base operand. Maintenance key selectors 14/15 are not implemented by this change.

`tools/recover_construction.py`, called by the existing economy extractor, follows actual enabled unit/bundle registrations. It refuses changed selectors, action fields, branches or unsupported bindings. `construction-source.json` retains typed costs, provider registrations, source property hashes and exact 20-byte instruction hashes. Runtime records/bindings are attached to the already-loaded economy JSON, adding no new startup fetch. The larger forensic receipt is not requested during play.

## Placement boundary

`stageConstruction` first checks the complete assembly price and invokes the registered gate for each unit against an independent treasury copy. It then applies the explicitly identified base-tool adapter charge and dispatches the creation-bound native debits. Only a fully successful result replaces the city treasury. It runs before auto-demolition or lot insertion, so insufficient funds or unsupported native actions cannot partially clear a site or charge it. This staging is a browser construction adapter; it does not claim the original whole creation-event ordering or complete lifecycle. Other original creation events, module creation and the existing partial switch state remain separate work.

This replaces part of the earlier direct subtraction without relabelling utility generation, water-map consumption, delivery, animations or maintenance as completed. Shutdown maintenance still stays unchanged because its native category-key and dispatch path is not yet implemented. Normal save/autosave and offline-reconnect policies are unchanged. Server replay uses the same native construction boundary and existing idempotent batch handling.

## Verification

Tests check all nineteen actual bindings, the six creation-debit bindings, original Float values, instruction hashes, intact zero/exact/insufficient-money debit behavior and unchanged source records. A wind assembly at exactly 8,000 reaches zero after its explicit 3,000 adapter and native 5,000 charge. At 7,999 it fails without placement. Injecting an unsupported action before an auto-demolish placement leaves the original city unchanged. The intact maintenance root still rejects its unresolved key selector without changing bins. Existing civic assembly, demolition, budget and save replay checks also pass.

The browser flow places a wind assembly and water tower by mouse while the API is unavailable, observes the exact combined §11,500 utility charge, restores the same state after reload, then replays and retries saves without another charge. The runtime economy payload grows by 4,304 bytes; larger receipts stay outside normal play requests.
