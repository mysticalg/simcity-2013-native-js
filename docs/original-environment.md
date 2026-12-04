# Original environment global rules

`tools/recover_environment.py` reads main bundle `00b1b104:40e0c700:1978ff2c` and its seven global-rule registrations in `0a989afa`. Each rule comes from the installed main AEB `08068aeb:40800200:622b9cd7`, SHA-256 `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. Bundle, compiled-library and independent UI payload hashes accompany the extracted development document `assets/rules/environment.json`.

The installed UI resource `67771f5c:40464200:7ccc548c` identifies the active-rain-storm resource `005f13b8`, cloud count `ce7bff0f`, temperature `35a123f9`, air pollution per hour `11a2434e` and the existing wind IDs. All 573 compiled global records were inspected for direct WindSpeed/WindDirection resource operations; none were found. This does not prove those values can never be changed by native code, map rules, other libraries or overrides.

## Decoding and bounded execution

`tools/erz.py` now retains the global rule's original 26-word header, flags, success/failure IDs, eight-byte dynamic-bin rows and 68-byte schedule. It bounds-checks dynamic tables and schedule references and rejects nonfinite schedule floats. Global property-set payloads are preserved instead of silently discarded. All 573 property sets in the installed library are empty; future nonempty payloads block the bounded global executor until their association and specialization are recovered.

`src/global-rules.js` explicitly executes the supported global resource subset. Dynamic mode 0 replaces input; mode 2 replaces output. Source scope 0 (the current bin set) and 3 (the game's global bin set) resolve to the same supplied state at this global execution boundary. Target scope must be zero. Other scopes/modes, missing bins/slots, malformed raw flags, unsupported property sets, apply-resource overrides, flag writes and event-bearing records fail before resource writes. Existing integer resource eligibility and write behavior come from `src/bin-rules.js`. Original next-rule IDs and application counts are returned; chains are not automatically dispatched.

## Rain-state and pollution examples

`b520ab37` has a rate of 60, a Day window from approximately 14:00 through 02:00 and chance 0.5. Explicitly invoking its resource operation increases active rain storms by one, bounded by the original bin capacity of one. A second invocation at full capacity does not apply. This is the original resource operation; a rain storm is not spawned or rendered by this executor alone.

`220a93bd`, `919e7435`, `d13305c5` and `0fa9eb85` each have rate 240, Day window 06:00–18:00 and chance 0.5. Their resource operations consume the active-storm token and the dynamically read current cloud amount. The latter reads source scope 3, which resolves to the same global set at this boundary. Tests use an explicitly supplied cloud count to exercise clearing; they do not invent an original cloud producer.

`830e6e83` has an Hour-period trigger. Its substitutions replace the previous hourly air-pollution amount with accumulated production and clear the production accumulator. `dde88ed2` has the corresponding source resource pattern for ground pollution. The available engine-reference semantics and the installed compiled rows support the implemented substitutions. There is no new gameplay trace from the current executable.

## Verification and incomplete integration

Tests run the actual recovered rules against selected original-capacity bins, check storm capacity and cloud clearing, exercise pollution rollover without touching unrelated bins, and verify unsupported records cannot modify state. A byte-exact 104-byte original global record and its contiguous schedule/operation/dynamic pool bytes have source offsets and hashes. Python fixture tests verify decoding, truncation/count guards and rejection of nonfinite schedules.

These rules remain internal simulation development. Normal play does not download the environment graph, create a weather timer or make extra region requests. Original scheduler initialization, random state, window boundary semantics, native dispatch/priority ordering, cloud/storm map effects, visuals, sound and environment interaction with units remain incomplete. Rule chance is preserved as metadata; invoking the executor does not roll or bypass a gameplay probability. No weather is added to city saves or silently advanced in the background.

The shared global substitution path later gained modes 3/4 for original dynamic upper limits and non-consuming thresholds. Unsupported scopes/actions and absent original observations remain guarded; this adds no weather scheduler. [Dynamic predicate recovery](original-dynamic-predicates.md).
