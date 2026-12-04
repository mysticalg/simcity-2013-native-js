# Original budget adjustment

Version 0.2.20 executes the original three-rule adjustment chain before the existing treasury debit/credit pair. This fixes an observable cash error in cities whose treasury cannot cover their gross expenses. For cash 50, income 80 and expenses 180, the earlier adapter debited 50 then credited 80, leaving 80. The recovered chain first cancels 80 on both sides, leaving adjusted expenses 100 and adjusted income zero; the treasury then falls to zero. Equal income and expenses no longer create money in a city with an empty treasury.

## Original records and execution

All records come from `SimCity-Scripts_287520926.package`, main AEB `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`.

| Rule | Compiled byte offset | Recovered operation |
| --- | ---: | --- |
| `3b785cde` | 1124849 | Read both existing adjusted amounts through original global-to-global from-bin input substitutions and consume them once. |
| `7094d9a7` | 1124993 | Copy original `Income` (`107fcdcc`) and `Expenses` (`ed995a56`) amounts into their adjusted counterparts through global-to-global output substitutions. |
| `d11c328b` | 1125137 | Consume one of each adjusted resource per application, with native min/max zero. The smaller amount bounds the applications, canceling the common amount without a guessed loop limit. |

Both success and failure branches of the first two records point to the next record. The last terminates. None has a standalone schedule, property specialization, flag write, event, transport, agent test or other unresolved action. The runtime invokes these records through the existing `runUnitRule` implementation, including its original from-bin substitution and integer-bin arithmetic. The graph is reachable from the original maintenance addition/removal continuations; its explicit invocation from the current hourly city adapter is not proof of the original scheduler.

`tools/recover_rules.py` validates the exact operands, source/target scopes, substitution flags, application limits and branch identities. It also projects the original raw Income and Expenses bin declarations alongside the three earlier budget declarations. `src/budget.js` uses those capacities and amounts; missing programs, declarations or unsupported actions fail instead of treating raw totals as adjusted totals. The runtime uses the already-loaded economy asset, with no additional request, save field, background timer or server simulation loop.

Tax production, fractional-to-integer conversion of the current city totals, maintenance producers, budget timing, debt and the wider original economy remain incomplete. The existing nonnegative truncation adapter is retained and explicitly distinguished from native tax rounding. The low-level `settleAdjustedBudget` still accepts already-adjusted values; live city hours now call `settleCityBudget` to perform the missing adjustment first. Browser and server share this path. Existing saved cash remains unchanged until the next locally simulated hour is saved under the existing manual/optional-five-minute policy.

## Maintenance and the full player command

`tools/recover_maintenance.py` separately recovers the enabled maintenance provider `77612fd4`, its registrations and complete eleven-rule success/failure graph. Every effective value retains its owning property TGI and payload hash. The wind base and its turbine each declare maintenance 40 and Power maintenance category `0f8cfc8e`. The water tower declares 100, inheriting Water maintenance category `60f5c80c` through `48e0c000:8ce11ad2`. All three lack `0cec98ab` in their effective ancestry. An absent key is not interpreted as a zero resource identity.

The on/off player command also has other enabled providers: six provider records for the wind base, eight for the turbine and seven for the tower, including some deliberately empty rule lists. The existing switch pair is therefore a partial implementation of the full command. This recovery preserves the static A2–A5 registration order without asserting the native dispatch order or silently executing all providers. Maintenance property opcodes 10/14, input-only mode 0, job updates and remaining lifecycle side effects are still guarded. Shutdown charges remain unchanged until that path is verified; this budget correction does not pretend to implement it.

The larger `maintenance-source.json` evidence document is never fetched by ordinary play. Tests compare the runtime adjustment records against the recovered graph, check source offsets and declaration provenance, exercise zero/equal/opposing totals and signed-bin limits, reject unsupported programs, reproduce the low-cash error through a mixed city and a restored save, and check a server save plus retry in an isolated database. These checks establish the bounded rule integration, not full native economic parity.

## Current maintenance update

Version 0.2.43 implements the bounded global-resource-key selector 14 and derives utility maintenance from the original creation/close/reopen program. Closed wind/tower maintenance now stops under the current policy; older pending work retains its prior costing until saved. This supersedes the earlier unsupported-selector/unchanged-charge notes above. Full lifecycle, other player-command providers, jobs and global simulation remain incomplete. [Evidence and boundaries](utility-maintenance.md).
