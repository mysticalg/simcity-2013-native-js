# Original water registration and schedule specialization

`tools/recover_water.py` resolves the installed water-tower Unit and its enabled `a8d0e850` bundle, preserving the periodic rule column `08080d58` and four event columns separately. The resulting `assets/rules/water.json` contains 65 reachable rules, stopping at transport creation. It records compiled-library identity, property-source hashes and the Unit's effective Float values. Other water-system bundles and the entire utility lifecycle are not claimed as recovered by this one graph.

The ERZ reader now retains the UnitRule→property-set mapping and decodes its 20-byte, big-endian property operations. This is separate from little-endian data-pool structures. It validates mapping indices, duplicate rule mappings and truncated records. An original 20-byte fixture from the installed library tests the schedule operation's layout.

For the tower, registered entries `0e1b2486` and `f955d0b2` have base SimInfo rate 8. Their property operation has opId 0, property `0c09da83`, multiplier 1, addend 0 and zero selectors. The Unit Float is 2. `src/rule-schedule.js` therefore specializes their effective rate to 2 while preserving the compiled definition. It supports only this direct schedule-rate operation with explicit finite Float state and positive integral results. Unknown operations, selectors, missing properties and unsupported rates fail explicitly.

This follows the available engine-reference specialization contract and matching installed compiled data. It is not a verified runtime scheduling trace from the current executable. A rate value alone does not determine initial phase, clock conversion, active-state checks or whether a rule is registered periodically. Production `b78dd3be` is a chained rule with no standalone schedule; it must not be independently scheduled every default interval. No wall-clock timer or city save writes were introduced.

Recovered property operations also modify resource operands. Those modes remain unsupported: the unit executor rejects them before resource writes. Worker/arrival evidence has been regenerated with these operations visible so a static placeholder cannot silently masquerade as a specialized runtime amount.

City utility production and delivery still use the existing provisional model. Connecting this original sequence requires remaining property operations, initializer events, active flags, scheduler phase and native delivery/map behavior. Normal play does not request this development graph.
