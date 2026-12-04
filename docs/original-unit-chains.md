# Original immediate UnitRule continuations

Version 0.2.26 adds `runUnitRuleChain` to the already-loaded `src/unit-rules.js`. The playable city's budget adjustment and utility on/off action now use this shared branch dispatcher. It follows the original compiled success/failure links after each supported resource/control rule. This is an immediate-continuation boundary, not the original root scheduler, transport dispatcher or complete city simulation.

## Installed script evidence

`tools/recover_unit_chains.py` reads H&V scripts in installed `HeroesAndVillains-Scripts_257365692.package` and compares named rules against `HeroesAndVillains-Scripts_277156632.package`. Eighty-nine readable rule blocks supply 109 matching continuation commands. For `chain TARGET`, both compiled branches target the named rule; plain `onSuccess TARGET` and `onFail TARGET` identify their respective branches. Each matched nonterminal branch has count one. Hashes, source TGI/lines, compiled offsets and the original fields of four selected records accompany `assets/rules/unit-chain-source.json`.

Macro-generated names, compound commands and mismatches are excluded. A branch match does not establish unchanged surrounding behavior across revisions, or that all 89 rules are executable. There is no new trace from the installed executable. Counts other than one, branch-event ordering beyond the existing explicit executor, scheduler queues and priorities require further recovery.

## Bounded execution

Each rule is resolved by its original identity and checked against its raw header and branch identities. Both nonterminal branches must have supported count one before that rule writes. The existing UnitRule executor still validates resources, scopes, dynamic substitutions, properties, controls, events and actions. A failed resource condition follows the original failure link; it does not automatically end a `chain` whose branches share the next target. Zero is the supported terminal identity.

Missing targets and unsupported records throw `NativeRuleChainError`, carrying the exact stopping identity, original cause and completed trace. Earlier native writes and emitted events remain applied; the dispatcher does not roll back or skip the unknown step. A configurable work bound, default 64 and at most 4096 steps, prevents an unbounded synchronous loop. Repeated rule identities are allowed within that bound rather than assumed to be invalid cycles. There is no continuation-count multiplication, connection discovery, context fabrication, agent creation or automatic dispatch.

## Gameplay integration and tests

The existing original three-rule budget adjustment now runs through this dispatcher with a three-step bound and complete-chain check. Raw income, expense estimates and hourly scheduling remain provisional. Treasury arithmetic and save formats are unchanged.

The original utility switch uses the same dispatcher with a two-step bound, preserving its failure-to-reopen path. As before, each attached unit is evaluated in an independent temporary context; no partial switch state reaches the caller if a later unit fails. This remains the recovered on/off provider, not the complete jobs, maintenance and lifecycle command.

An explicit test fixture also runs the original H&V chain `24f13c03 → fafb955a → 6cb6500e`: two unlock checks followed by a previously arrived-agent resource handoff. Its supplied point counts, capacities and carried prisoner are diagnostic fixtures, not a newly simulated capture or native bootstrap state. Tests verify both unlock-success and unlock-failure paths, exact continuation order and unchanged failed outputs. Another original rule with distinct success/failure links verifies the stopping identity when its next record is intentionally absent. Missing/unsupported targets, header mismatches, unknown branch counts and bounded cycles retain precise partial traces.

The patrol continuation remains separate: `d338a6d5` needs an actual connected-unit transfer; `8102050c` includes handler `54abdf8c` and six original sink operations. A shared chain dispatcher does not satisfy either requirement or put moving cars in the city.

Local browser checks exercise keyboard/mouse and simulated-pad utility controls, original switch audio, disconnect handling, explicit Save, disabled autosave and the optional five-minute autosave. Physical controller behavior is not established by simulation. Read-only hosted checks use bundled evidence and explicit unsaved fixtures. The larger source document is not requested by ordinary play. The dispatcher stays in an existing module, with no additional module request, timer, per-frame work, region sync or city-save field. Five-minute region refresh and optional five-minute autosave remain unchanged.
