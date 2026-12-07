# Original residential creation events

`tools/recover_residential_create.py` produces `assets/rules/residential-create.json` from the effective installed residential Unit and ordinary-bundle properties. It retains all 18 homes, their ordered active bundle origins, 22 distinct slot-0 roots, 27 distinct slot-1 roots and 113 original continuation records. Each layer separately records whether initial-control property `0a88d179` is present; it is absent from all active layers of these 18 homes. Property operands and complete original rule records remain intact.

The captured executable establishes the zero flags without borrowing an intake predicate. Code SHA-256 is `d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39`. The extractor requires this exact captured code hash. Original functions were exported read-only into the owning workspace's `work/native-runtime/residential-lifecycle/`; the corresponding Ghidra receipt is `work/native-decompiler/residential-lifecycle-owners.log`.

| Native source | Confirmed operation |
| --- | --- |
| `0061f8e0`, instructions `0061f9d1/d7` | Constructor zeros entry flags at `+418/+41c`. |
| `00620df0`, `00620ebd`, `00620ef3/f9` | AddBundle reads only actual `0a88d179` bit declarations and ORs them into those entry flags. |
| `00621094` to `006210ac` | Appends property `08327d48 + slot` for event slots 0 through 21. Creation registrations are slot 1, property `08327d49`. |
| `0061dfa0` | Appends each resolvable rule in source order; no deduplication loop is present. |
| `00621d50`, `00621fa4` through `00621fb6` | Copies entry flags to live Unit flags `+200/+204`. |
| `005e6540`, calls `005e6695/005e66a3` | After creation observers and spatial registration, runs event slot 0 and then slot 1. Invalid reference returns `-3`. |
| `005df240` → `005df0e0` → `00620950` | Walks ordered event registrations and executes each full rule/continuation, checking reference stamps. |
| `00622960` | Save reader restores saved flags and inventories after FillFromProps; this path does not dispatch slot 1. |

The complete compiled source is installed `SimCity-Scripts_287520926.package`, TGI `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Every property resource has a separate package/hash receipt in the generated asset.

The actual shared creation root `6f51dacc` sets Foundation bit 13 and UnderConstruction bin `ebacef66`, with fallback `2d28528d`. It also requests property-view change `14e5cde1` in raw field 30; the fallback selects `ebacef66`. Native `0061e6f0` at `0061ef0a` applies this field through the Unit's `+2ac` property-view selector and `005cbfa0`. The executor now supports this action only with an explicit original view owner, lookup and state-change receiver. It validates those interfaces before resource/control writes. The declared home inventories lack `1cbf8231`, so the tested original branch fails the first record and executes the actual fallback, setting Foundation and UnderConstruction while selecting `ebacef66`. Workers remain zero. Without the view owner/receiver, the entire record still rejects before mutation.

`src/unit-property-views.js` ports the complete `005cbfa0` selection algorithm: alternate group, indexed/named state table, registry lookup and base fallback. It selects property sets rather than inventing a merged overlay. Its verifier executes the complete original function for 168 cases. Both recovered construction state sets retain original Vector3 `08a20f17 = [0,1,0]`. Native `0061d410` invokes real observer phases and queues state-change slot 10 after the property selector changes. The browser owner must supply this consumer; the bounded executor does not synthesize it.

Residential creation records `c273cfd8` and `2c20f863` are independently supported: the former sets EnoughDesirability bit 30, and the latter increments the two original global counters after the Unit key-property substitution. The tests execute these exact records from actual zero initial flags and declared local/global bins; workers remain zero and Vacant remains unset. These are subprogram checks, not permission to skip other creation records. The combined slot-0/slot-1 graph has 21 roots with flags `18`, including map-key specialization `op15`; the executor continues to reject these until actual map state and semantics are supported.

`src/native-unit-event-dispatch.js` ports the bounded original event-order and reference-validity boundary. `tools/verify_native_unit_event_dispatch.py` executes both complete original functions unchanged against supplied registry/rule interfaces: 55 ordered event cases and four creation-owner branches match the JavaScript dispatcher. A rule's failed resource predicate is distinct from invalidating its Unit reference. The wrapper propagates unsupported execution and requires an explicitly absent bound transaction; transaction cleanup is not synthesized. It does not allocate a Unit or enable a partial event program.

The asset lists 53 selected global resource dependencies, including original key-property replacements. All 53 have declarations in `global-bins.json` and amounts in the recovered Cape Trinity bootstrap. Static declarations and bootstrap are not live regional inventory. Map initializers, property-view state and observers, construction transactions and incoming residents must be connected before whole creation can be enabled. The browser provisional `lot.grown` transition is not the original construction timer and must never invoke `ed171d40/43/42` as a shortcut.
