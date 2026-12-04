# Original water registration and schedule specialization

`tools/recover_water.py` resolves the installed water-tower Unit and its enabled `a8d0e850` bundle, preserving the periodic rule column `08080d58` and four event columns separately. The resulting `assets/rules/water.json` contains 65 reachable rules, stopping at transport creation. It records compiled-library identity, property-source hashes and the Unit's effective Float values. Other water-system bundles and the entire utility lifecycle are not claimed as recovered by this one graph.

The ERZ reader now retains the UnitRule→property-set mapping and decodes its 20-byte, big-endian property operations. This is separate from little-endian data-pool structures. It validates mapping indices, duplicate rule mappings and truncated records. An original 20-byte fixture from the installed library tests the schedule operation's layout.

For the tower, registered entries `0e1b2486` and `f955d0b2` have base SimInfo rate 8. Their property operation has opId 0, property `0c09da83`, multiplier 1, addend 0 and zero selectors. The Unit Float is 2. `src/rule-schedule.js` therefore specializes their effective rate to 2 while preserving the compiled definition. It supports only this direct schedule-rate operation with explicit finite Float state and positive integral results. Unknown operations, selectors, missing properties and unsupported rates fail explicitly.

This follows the available engine-reference specialization contract and matching installed compiled data. It is not a verified runtime scheduling trace from the current executable. A rate value alone does not determine initial phase, clock conversion, active-state checks or whether a rule is registered periodically. Production `b78dd3be` is a chained rule with no standalone schedule; it must not be independently scheduled every default interval. No wall-clock timer or city save writes were introduced.

Recovered property operations also modify resource operands. The verified local/nearby output and both-operand subset is now implemented; other modes are rejected before resource writes. Worker/arrival evidence has been regenerated with these operations visible so a static placeholder cannot silently masquerade as a specialized runtime amount.

City utility production and delivery still use the existing provisional model. Connecting this original sequence requires remaining property operations, initializer events, active flags, scheduler phase and native delivery/map behavior. Normal play does not request this development graph.

## Resource operand specialization

`src/resource-properties.js` implements the available engine-reference semantics for opId 7 (local) and 8 (nearby), with data16 selecting an operation and data8 selecting output-only (1) or both input/output (2). Only zero data32 and finite expressions producing nonnegative integral amounts are supported. The original compiled object is preserved. Runtime from-bin substitutions run after these property substitutions. Other modes, selectors, fractional conversions and invalid targets remain explicit failures.

Missing Float values have two distinct meanings at this boundary. An incomplete caller context is rejected. When a caller explicitly provides a complete effective Float map, an absent property preserves the original operand, matching the reference's missing/non-Float fallback. No absent value is silently turned into zero. Schedule operations remain separate metadata for the schedule specializer.

The original `11514ba4` fixture from installed compiled byte offset 223877 has a local TotalWorkers operation (0,0) and property `0a7917c8`, opId 7, data8 2. A property value of 5 specializes that operand to (5,5): at least five workers are required, with no net consumption. This tests the resource gate only; the full original rule also contains an agent test, which remains mandatory and unsupported by automatic execution. The source fixture retains its original control words and success/failure IDs.

The original checkout `2d0ab109` fixture also retains its full property-operation list. Its nearby output instruction targets `0e854247`, slot 1, mode 1; an isolated-instruction test changes that output without modifying the payment operand. The complete checkout still requires other property modes and transaction state, and is not claimed as operational. Both fixtures come from the same installed compiled resource identity documented above. Semantics follow the available development-engine reference; no live trace from the current executable was captured.
