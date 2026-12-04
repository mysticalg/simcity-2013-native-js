# Residential roles and commuter departure recovery

`tools/recover_commuters.py` reads the installed main compiled rule library (TGI `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`) and residential simulation properties. The bundled `assets/rules/commuters.json` contains 42 departure/gate records reachable from the three wealth-class worker roots, stopping each branch at its first transport-bearing record. This is a bounded static departure graph, not the complete commute cycle or an executed scheduler. Property inheritance receipts and raw rule words retain the source identity.

## Correct transport boundaries

UnitRule records contain 34 big-endian words, then `transportCount` big-endian `Iff` rows, then two final words containing agent/handler identities. Record length remains `144 + 12 * transportCount`; transport rows start at byte 136, not byte 144. The old bounded reader skipped the correct total length but would misread transport-bearing record tails if used for agent decoding. Global budget-rule offsets are unchanged.

Each transport row carries a sink ID and a two-float life vector. The pair is preserved without interpreting it as a delay or as game minutes. The corrected worker sample `751b1a2c` names car agent `66b91bdf`, car handler `54abdf8c` and four valid sink candidates, beginning with `1bb6f93b`. The previous displaced reading would produce floating-point bit patterns such as `bf800000` as false sink IDs. Two byte-exact original record fixtures test transport placement, subsequent record alignment and truncation rejection. The source's schedule record is decoded separately, with its raw fields retained; a base rate is not proof that a chained or sink rule runs periodically.

## Runtime change

Residential capacities use the original properties:

| Capacity | Property |
| --- | --- |
| Population | `0a7917cb` |
| Resident workers | `0e33502e` |
| Resident shoppers | `0e335022` |
| Children | `0a7917cc` |

For the recovered W1 D2 residential asset these are 60, 40, 20 and 15. Worker plus shopper capacities equal population; children are a separate quota and must not be added to the total. W1 D1 assets use 6, 4, 2 and 2. These values are already present in the bundled original building catalog.

The existing provisional occupancy model now projects resident workers and shoppers from these original capacities, replacing its fixed `population * 0.3` labour threshold. The provisional happiness calculation compares available jobs with the projected worker count. Inspect shows the building's worker capacity. These are **capacity-based estimates**, not actual employed, at-home or in-transit resource-bin counts. Growth, occupancy, employment, utility allocation and happiness still require original rule/scheduler integration.

## Incomplete behavior

The original root `07a49947` tests resident-worker availability, paused-worker state and a global quota, then branches into pedestrian/car departure paths. Density checks select transport-bearing rules. Exact control masks, property specialization, dynamic from-bin substitutions, sink eligibility, demand/arrival initialization, trip scheduling, vehicle motion, return trips and regional exchanges remain unfinished. The recovered rules are not yet automatically executed against invented bin amounts. No decorative traffic is used as a substitute.

The new static departure evidence is bundled but not fetched during ordinary play. Role calculations use the already-loaded catalog; this update adds no per-tick network traffic or database writes. Save remains manual or optional five-minute autosave, off by default.

## Unit execution development

`src/unit-rules.js` now executes the verified resource/control subset of an explicitly dispatched UnitRule. It checks the decoded local 64-bit flag mask, combines availability across supplied local/nearby/map/global bin contexts, applies the native minimum/maximum bounds, writes supported resource operations and local flags, and returns original success/failure IDs and counts. It does not automatically run chains or infer a schedule. Four original flag-refresh records are included alongside the 42 departure records; their probabilities remain external scheduling decisions, rather than being rerolled when checking conditions.

The first 32-byte control block matches the installed local flag test/set samples. The remaining eight control words are preserved without interpretation; nonzero values prevent execution. Dynamic quantities, property limits, event payloads, unit/graphics actions, agent tests, transport creation and other unknown action flags are also rejected before writes. Missing decoded controls or flag state cannot silently become zero. The worker root can therefore execute its real gate checks against explicitly supplied state, but the transport-bearing launch is not reported as executed. This engine is not yet connected to the city simulation and does not make commuters operational.

The current installed executable SHA-256 is `4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35`, different from the available reverse-engineering reference executable. Candidate function addresses from that reference do not produce matching code in this file and are not treated as verified behavior of the installed executable. Further scheduler/agent recovery must establish the relevant code or use directly verifiable data/observations.

## Arrival graph recovery

`tools/recover_arrivals.py` follows the 20 delivery roots registered by the recovered building sink bindings. The installed compiled library contains 199 reachable UnitRules before nine transport-bearing boundaries; no referenced nonterminal branch is missing. Both success and failure branches are retained. This is a static graph and does not prove runtime reachability or ordering. The extractor verifies the compiled library against the destination evidence SHA-256 before accepting it, and the output binds itself to the exact destination JSON hash.

`assets/rules/arrivals.json` preserves each record's raw words, source byte offset, resource operations, control block, schedule and transport rows. Rule `d05150c8`, for example, consumes one unit of local resource `73d7b6c5` (1943516869), subject to its original bounds. Tests exercise that supported leaf with explicit bins and verify that unrelated resources are untouched. Entry `c76a1165` has agent-test fields and must still fail explicitly in the current executor. Testing a leaf does not establish the entire arrival transaction.

This recovery is development evidence, not yet part of the running city simulation. Ordinary play does not fetch the arrival graph. Native agent tests, transaction binding and amount specialization must be resolved before dispatching these chains automatically. No additional sync requests, periodic writes or decorative commuter motion were introduced.

## Native agent-test tables

The original ERZ 5/2/14 unit header stores the agent-test pool offset in word 31 and count in word 32. Each pool row is a little-endian type ID followed by two Float32 range values. `tools/erz.py` now decodes this table with count, byte-boundary, finite-value and ordered-range checks. Original Float32 bit patterns are retained alongside decoded values: `7f7ffffe` is not `FLT_MAX` (`7f7fffff`), and the reference describes a different native path-check branch for that distinction.

All 28,441 installed unit rules were decoded through this reader. There are 2,527 rules with agent tests and 2,747 test rows: 2,396 rules have one test, 52 have two, 69 have three and 10 have four. No referenced test table exceeded the original data pool. This establishes table layout and stored requirements, not runtime eligibility.

The worker launch `751b1a2c` has a test for destination type `1bb6f93b` with raw range `(400, 3.4028232635611926e38)` and upper bits `7f7ffffe`. The independent bus redirection sample `03d4180a`, original record offset 3,372,857, tests type `377aa3b3` with lower value zero and the same upper bits, matching the available OpenSCP bus-loop reference. Both original records and their exact table bytes have hashed fixtures. The recovered 46-record departure graph now includes these explicit tables.

The range values are not converted into a guessed maximum travel distance. The native reference requires destination-pool availability/capacity and, for these samples, path attachment and endpoint distance checks. Their complete runtime semantics, transaction context and routing behavior are still missing. The executor continues to reject agent-test-bearing rules before any resource or flag writes; decoding a table does not make commuter dispatch operational. Normal gameplay does not fetch this forensic graph.


## Dynamic bin quantities

The ERZ decoder now reads bounded eight-byte from-bin rows, retaining raw flags, scope indices, operation slot and source resource ID. `specializeUnitRule` supports direct input replacement (mode 0) and output replacement (mode 2), including a source bin's remaining capacity. It resolves against explicitly supplied bin state before resource tests/writes and leaves the compiled rule unchanged. Missing bins, invalid slots and other modes fail before writes. It does not infer nearby/transaction units or initialize bins from properties.

An installed `b78dd3be` fixture has local output 999999 and row bytes `00200000fe5a6a2b`: local WaterMin (`2b6a5afe`) replaces the output. The implementation follows the available development-engine reference and matching installed compiled layout; it is not a verified live trace from the current installed executable. Tests cover changing source quantities, output-capacity failure, missing state and truncated pool data. Automatic city water production still uses the existing provisional model; this interpreter capability has not been connected to its scheduling or initialization yet.

## Building resource declarations

`tools/recover_resource_init.py` resolves the installed catalog's 11 base-game Unit entries and their ordered A2–A5 bundle lists after B2 exclusions, retaining 537 core/bundle layers and 195 source-property hashes. `resource-init.json` records declared capacities/explicit amounts separately from capacity/amount property mappings and multipliers. It retains whether a resolved Unit value is a Float. Missing columns remain null; they are not treated as guessed defaults. Core mappings remain visible as evidence, but the native ordinary-bundle override stage skips them.

The bundled water tower `bbf240b9-bbf240b9` enables `a8d0e850`, whose amount mapping uses property `0cd9c693` (Float 80) with multiplier 1 for `WaterMin` (`2b6a5afe`). This closes the static property-to-dynamic-rule source link for the previously extracted water-production rule. It does not yet establish the full initialization event sequence, duplicate-bin merge/override execution, transaction state or scheduling. Source data is not fetched by normal play and has not replaced city resource state. Addon and conditional runtime overrides remain unresolved.

## Bounded initialization executor

`src/resource-init.js` now replays ordered declarations, merging repeated resources with maximum declared capacity and explicit amount rather than adding them. Missing declaration amounts use the native zero starting value. Ordinary bundles then apply their Float property mappings in capacity/amount order; core mappings are skipped. The supported mappings have nonnegative multipliers and integral products. Amount overrides clamp to capacity. Fractional conversions, inversions and out-of-range values remain unsupported instead of silently choosing a conversion. This implements a subset of the available engine reference, not an observed initialization trace from the current executable.

Seven bundled definitions pass this bounded initializer; four fail explicitly on fractional products (for example 9.5 or 1.5 for resource `7dd2b9af`). The initializer preserves declarations such as `d5ce61f8` amount 1 / capacity 0, found in bundle `54e477a9`. `ResourceBins` accepts that stored state only with explicit `allowOverCapacity`; the usual constructor remains strict. Positive-production eligibility clamps negative remaining space to zero, so an over-capacity declaration cannot turn a negative application count into resource writes.

The water tower now passes a test that uses its full recovered declaration list and property bindings to construct its bins, then explicitly invokes original `b78dd3be`: `WaterMin=80` replaces the placeholder and `WaterToTransmit` changes from 0 to 80. No test-provided production amount is substituted. This proves the bounded property → initialization → rule-operation path, not a full water simulation. Initializer events, active flags, scheduling, delivery, depletion, addon overrides and city integration remain unfinished. Normal play does not load these development definitions or run this initializer yet.

## Explicit transaction scope

The isolated compiled `02000000` agent-resource scope now executes against an explicit independent transaction inventory. Original transport prototypes can be copied without inventing a carried worker, and original W1 return accounting is tested with an explicit arrival fixture. Launch, travel and automatic city dispatch remain guarded. [Source matches and boundaries](original-transactions.md).
