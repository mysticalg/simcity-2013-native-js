# Native worker departure integration

This development implementation executes the three intact W1 car-departure records `751b1a2c`, `751b1a2d`, and `751b1a2e`. It connects recovered property specialization, route-cost eligibility, source/global resource accounting, original transaction prototypes, and queued sends. It does not yet run in normal city play or produce rendered traffic.

## Current executable evidence

The installed executable SHA-256 is `4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35`; captured code SHA-256 is `d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39`. These addresses are derived from this executable and the administrator capture, rather than the different development executable described in older references.

The actual core constructor is `005e3be0` (primary vtable `00d20888`). Its definition/script interface points to the object constructed by `005f7130` (primary vtable `00d20ca0`). Interface slot `f0` dispatches `005f7740 → 00601fa0 → 00601180`, the current property specializer. Numeric selectors 5 and 6 update minimum and maximum applications at native offsets `3c` and `40`. Float expressions use native SSE rounding through read-only constant `00d20de4 = 12582912`, including ties to even. Missing/non-Float properties retain the base value.

The car handler's primary vtable is **`00d26b84`**, established by constructor `00733190`. `00d26b90` is twelve bytes into that table, not its base. Slot `24` dispatches agent-test iteration `0083b7d0`; slot `84` dispatches the single test `0071fb00`. A positive sink-context total is mandatory. Exact `(0, FLT_MAX)` has a capacity-only fast branch. Other ranges require source-unit path attachment and accept either directional route cost in the minimum-inclusive, maximum-exclusive interval, clamping negative costs to zero. The worker's upper bound is `7f7ffffe`, which does not take the `7f7fffff` fast branch.

Core eligibility is `006201e0`; combined action/resource execution is `0061e6f0`; bin arithmetic is `006071f0`. For flag `02810000`, the original code consumes source/global resources for the full accepted count and allocates a separate transaction per application. Each transaction loads one application of the agent operations into the original declared car bins. `005db460 → 005db360` performs the send and creates the six-word queue record. Native transaction offset `18` stores the **source rule index**, rather than the source unit slot. Source unit references are separate slot/stamp fields initialized during creation.

Worker UI event `39f1ddd6`, type `84`, flag 1, is handled by `0076fe50 → 0076c310`. It is conditional on the selected unit matching both slot and lifetime stamp. Flag 2 bypasses the UI suppression predicate. A success callback walks the UI-event list once after the complete application batch; it does not emit one copy per worker. Special event identities with additional object actions and parameter payloads remain unsupported.

## Validation scope

Read-only verification tools execute original captured instructions in an isolated emulator, without writing to the installation or running process:

| Tool / fixture | Original executions | Explicit boundaries |
| --- | ---: | --- |
| `verify_native_rule_property_limits.py` | 456 | Typed property lookup and empty auxiliary storage; numeric expression and writes are unhooked |
| `verify_native_unit_ui_event.py` | 64 | UI suppression, explicit unit references, structured-message consumer |
| `verify_native_car_agent_test.py` | 256 | Sink/context lookup and source-unit attachment; range/capacity comparisons are unhooked |
| `verify_native_worker_departure.py` | 36 | Definition/index queries, prototype allocation, registered reachability provider, no delta observer; eligibility, arithmetic and send-queue code are unhooked |
| `verify_native_unbound_rules.py` | 21 | Original library lookup and explicit absent transaction; complete construction forwarding and agent-input eligibility are unhooked |
| `verify_native_dynamic_sources.py` | 8 | Resource-index lookup and explicit bin tables; missing-source detection, zero substitution and Boolean result are unhooked |
| `verify_native_resource_keys.py` | 24 | Typed property lookup and preallocated private operation pool; full local/global key specializer is unhooked |
| `verify_native_transaction_dispatch.py` | 4 | Four core dispatch callees and explicit lifetime/queue storage; complete deferred queue consumer is unhooked |

The JS implementations match these outputs. Tests also combine the recovered car gate and worker accounting, confirm conservation between resident workers and original carried `SimWorkerW1`, verify independent per-car inventories, apply the original residential batch limit, and reject missing providers or exceeded allocation budgets before writes. Emulator inputs contain explicit synthetic inventories and route contexts; they are not a captured populated city's runtime state.

## Household and workplace supply

`home-completion.json` recovers the actual `bbaad3d0` construction-completion sink binding to root `ed171d40` for four bundled W1D2 residential variants. The unbound continuation closure contains 74 original records. With an explicitly absent bound transaction, the tested path completes 33 records: completion flags and global household accounting, capacity-based population/token fill at `337a4d2f`, six original failed construction-forwarding rules, global normalization and the remaining applicable continuations. Each of these four homes starts with zero ResidentWorkerW1 and finishes with its declared capacity of 40. This root is not an OnCreate or routine immigration event. Other residential completion bindings remain separate recovery work.

`worker-registrations.json` preserves eight original records and attached day/night roots for 86 bundled workplaces. `5ec841a2` opens the day chain in the original .25–.6666667 window; `1352cc9e` opens the night chain in .75–.1666667. Both test the original local control state. The property-based `31793811`/`ee4f7a45` outputs have base value zero, so an extraction that looks only for positive literal producers misses them. For the original wind plant, the intact chain registers seven W1 and three W2 slots. Its turbine has no worker contribution resource, causing the final connected-source rule to take its native failure continuation. The one-shot gate prevents registering the same capacity again on a second immediate invocation.

An integration test now initializes original home/plant declarations, executes their completion and registration chains against one shared original global inventory, then executes the intact W1 departure. It creates seven original car transactions carrying one SimWorkerW1 each, leaves 33 resident workers at home and consumes the seven registered W1 slots. No worker or job amounts are manually seeded. OpenForBusiness state, invocation timing and reachability are still explicit test inputs; the test does not establish a normal-city journey or arrival.

`deferred-transaction-dispatch.js` executes the recovered deferred queue consumer `005e6450`. It checks transaction lifetime stamps before dispatch, resolves stale target-unit references to `-1` for kind 3, passes the original arguments to all four core callees, processes records appended during callbacks in the same pass and clears the queue after a completed pass. The caller must provide the actual core/handler routines. Invalid input or execution-bound errors do not silently discard the queue and must not be retried as though earlier dispatches were rolled back. Queue fields follow the original words: kind, transaction, transaction stamp, rule index, target unit, target-unit stamp. The combined resource integration test now also dispatches all seven transactions to the startup boundary, preserving their carried inventories.

Numeric property selectors 11 and 14 select local and global resource keys respectively. Missing/non-Key properties retain the original key. From-bin substitution `006070c0` writes zero and returns failure when a resource is absent from a known inventory; the executor now follows the failure continuation without resource writes. Unknown inventory/topology remains an error. The existing strict standalone specializer still requires its source resource.

## Remaining integration

`worker-departures.js` returns the original continuation identity and owns explicit transaction records. It does not manufacture a population from occupancy or road proximity. Normal browser cities still use provisional population/occupancy and do not hold these native residential and workplace inventories. Construction-completion admission/timing, remaining residential variants, control-state transitions, native scheduling and the post-departure continuation graph need city integration before automatic dispatch can consume those inventories correctly. The recovered workplace registration above replaces the earlier uncertainty about where the tested W1 departure capacity originates; it is not a missing administrator-capture prerequisite.

The queue processor above still needs its actual core/handler startup connected. Destination selection/reservation, source attachment, actor creation, junction/route transitions, destination admission and delivery, return/cancellation cleanup, and save/offline replay integration remain. Native motion helpers and original vehicle models exist separately. Walking Sims require their pedestrian journey and actor paths as well. No decorative substitute traffic is enabled.

The saved administrator code/data capture is sufficient for the bounded work above. Rerunning the old code/constants reader would not capture the missing live unit/journey state. A live collector still needs a validated active-city core locator and bounded runtime object/registry layouts; the global `00fe13b8` is assigned the owner's second core, while car handlers are registered on the first, so it must not be assumed to be the active traffic core.
