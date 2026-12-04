# Original small-turbine wind rules

`tools/recover_wind_rules.py` reads the installed main compiled library and the effective small-turbine Unit definition. It retains the wind bundle `3f5dc168` separately from the turbine's other enabled bundles. `assets/rules/wind.json` contains 22 reachable rules, five periodic registrations, four entries in event column `08327d49`, and three in `08327d4d`. Original compiled byte offsets, property operations, bin substitutions, controls, agent tests, handler identities and success/failure events remain intact. Traversal follows both branches and stops at transport creation. These development records are not requested during normal play.

The source is `SimCity-Scripts_287520926.package`, resource `08068aeb:40800200:622b9cd7`, 5,947,232 bytes, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Property payload hashes accompany the effective Unit definition. This is data read from the present installation, with no installation changes or downloaded game components.

## Wind input and animation gate

Both local WindSpeed (`66e9b6bc`) and the visual animation resource (`904a24e5`) declare capacity 600 and starting amount zero. Neither the capacity nor an overlay's wind-map cell defines a rotor spin rate. The extra local resource `4c47d5c0` declares capacity 16, starting amount one.

The periodic entry `7f4cd1af` leads to `f148ba4c` on either branch. It has raw flags `80000000`, nearby/global operations and a rate property `0afb9883`, which resolves to 2. It is not executable by the current bounded interpreter. The chain's next record, `f148ba4c`, specializes local WindSpeed's input to its existing amount and output to global WindSpeed. It also clears derived local amounts and subtracts the previous local contribution from a global bin. Those global writes require real global capacities, which the recovered bootstrap amount table does not supply.

`4456e083` then adds the amount from `4c47d5c0` to local WindSpeed, conditional on a global WindSpeed check. Thus even the local wind input is more than a direct copy of the starting overlay label. `5b81899c` requires local controls and a local resource condition before entering `0ecb8637`.

`0ecb8637` would add local WindSpeed to the animation bin, but it also carries an actual agent test (`4c8f415e`), handler `54abdf8c`, and an alert event on failure. The bounded executor rejects this record before writing bins. Extracting the resource operand alone does not establish that its native gate passed. No gate is removed to make the blades move, and no automatic phase controller is introduced.

## Executable production leaf

The event-registered `c06ee7f8` record has a local WindSpeed check `(input=4, output=4)` and a local `757068cf` output. Its opId 7 property instruction specializes that output from turbine Float `0d2febc0=40`. Tests run the intact record through the resource initializer and existing native UnitRule interpreter: three wind units fail, four pass, successful execution retains wind amount four and produces 40 into `757068cf`. Both branches return original continuation `e6972b5a`.

The original three-rule sequence can now execute with explicit original global bins and inferred opId 10/global specialization. It records scaled production and clears the transmit bin. This is not automatic power production or delivery. [Property-scope evidence and complete sequence](original-property-scopes.md). The main generation path additionally contains agent gates, raw rule flags, a dynamic bin mode 4, nearby-unit contribution accounting, global state and scheduling. Several resource steps are now implemented; unverified gates and dispatch remain guarded. The live game's existing provisional utility totals have not been replaced with this isolated leaf or relabelled as native simulation.

## Verification and limits

Tests check native registration categories and links, declared capacities/amounts, dynamic operand substitution using a read-only global amount context, the wind threshold and configured output, and rejection of the original guarded records without bin changes. No global capacity is fabricated for these tests. Property specialization and arithmetic follow the available development-engine reference combined with installed data; they are not a gameplay trace from the current executable. Automatic timing, native phase accumulation, full power delivery and region interactions remain incomplete. There are no new timers, network reads during play, or save writes.

## Global capacity recovery

The later [global declaration recovery](original-global-bins.md) supplies real capacities for the reset sequence. Tests now execute `f148ba4c` and `4456e083` against initialized source local bins and selected global observations with original capacities. Subsequent dispatch, flag/agent gates and automatic phase control remain incomplete.

The dynamic mode-4 threshold in `61f012d8` can now be resolved from explicit source bins, alongside the original contribution replacement operands. One explicit reciprocal source link can execute; multi-target dispatch and the remaining city integration are still incomplete. [Dynamic predicate source matches and limits](original-dynamic-predicates.md).

The accounting record `61f012d8` now executes against the actual recovered single turbine→plant link, replacing its previous contribution without double-counting. This is an explicit accounting invocation, not an invented production continuation or automatic wind loop. Decrease/reset paths, remaining properties, agent tests, dispatch and animation remain unfinished. [Single-link execution and tests](original-connected-scope.md).

Version 0.2.27 can run `c06ee7f8 → e6972b5a → e6972b5b` as an explicit original production sequence, including global property specialization, scaled local/global accounting and transmit cleanup. The reset can remove its previous recorded contribution. The selector inference, source counter values and still-mandatory scheduler/agent/animation boundaries are documented in [original property scopes](original-property-scopes.md).
