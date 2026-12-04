# Original transaction resource scope

Version 0.2.21 adds an execution boundary needed by native commuters: carried transaction resources are distinct from nearby-building resources. This is simulation-engine work. It does not add moving cars, automatic commuting or a new inspection screen to the playable city.

## Independent source matches

`tools/recover_agent_scope.py` reads the installed readable H&V scripts in `HeroesAndVillains-Scripts_257365692.package` and compiled library in `HeroesAndVillains-Scripts_277156632.package`. Twenty-seven named rules have complete literal `agent` operand tables exactly matching the compiled second resource table and isolated rule flag `02000000`. Matches include `in`, `out`, `atLeast` and `is`. Each retains the source package, AEC TGI/hash/line, original operand names, compiled offset and full compiled record in `assets/rules/agent-scope-source.json`.

The two installed revisions are not assumed identical. Macro/expression-containing agent tables and mismatched tables are excluded. These matches identify the literal operand association and scope selector; they do not establish unchanged surrounding DLC behavior or a runtime trace from the installed executable. The native engine reference also describes a bound transaction whose resource bins are used during rule execution.

`src/unit-rules.js` accepts precisely the isolated `02000000` flag in addition to the existing zero-flag subset. For this mode, the decoded table historically labelled `scopes.nearby` resolves to the caller's explicit `context.agent`. Counts, resource writes and dynamic from-bin reads use the same selection, and change records label the actual scope `agent`. The original compiled object remains unchanged. Missing transaction state and inventories aliased to local/nearby/map/global state are rejected before writes. Ordinary zero-flag nearby-unit rules keep their earlier context. Unknown flag combinations, dispatch, agent eligibility, events and lifecycle actions remain guarded.

## Independent transport inventories

`src/transactions.js` implements the declared-prototype branch of the reference's `CreateTransaction`: copy the resolved TransportEntry's resource-bin capacities and starting amounts into a new independent inventory. The existing recovered destination document supplies six original commuter prototypes, including regular car entry `66b91bdf` with 29 resource bins. Empty prototypes, whose native fallback derives bins from rule output operations, remain unsupported. No capacity, initial worker or handler registration is invented; invalid/duplicate rows and unresolved entries are rejected.

Creating this inventory does not run a departure, allocate an engine transaction slot, establish a source/destination, send a packet, create a visual agent or imply that a route exists. In particular, the regular car's `SimWorkerW1` bin `c86636f4` starts at zero. A prototype is not an already-dispatched commuter.

## Worker return accounting

Original main-library rule `363704b5` can now execute intact against explicitly supplied native home, global and transaction bins. It consumes one carried `SimWorkerW1`, restores `ResidentWorkerW1` and the home-side resource `0439ad84`, consumes the two original home-side outgoing tokens, increments global `b1731656`, and returns its original continuation `5f33f1b2`. Tests first confirm that an empty original car prototype cannot pass the rule, then supply an explicit arrival fixture. The home inventories use recovered initialization and the selected global bin uses the original capacity and observed bootstrap amount. Launch, travel and earlier lifecycle stages are deliberately not claimed by this fixture.

Other rules now have a correctly typed execution context, but this does not make all 199 recovered arrival records runnable. The surrounding worker path still includes unresolved property/flag/action variants, events and other operand modes. A source census also found 843 negative-input operations across 809 main-library UnitRules, with values -1, -2 and -6. A later literal Paris-script match identifies the free-capacity encoding. Signed-input/zero-output checks now execute without producing resources, with the inference/runtime-verification limits recorded separately. Mixed signed variants remain guarded. [Free-capacity recovery](original-free-capacity.md).

## Runtime cost and verification

The live city's current capacity-based worker estimates are unchanged. The new prototype module and larger evidence documents are not loaded by ordinary gameplay. The shared UnitRule module has only a constant-time scope selection when a rule is explicitly invoked; no scheduling, network polling, per-frame simulation or save writes are added. Manual save and optional five-minute autosave remain unchanged.

Tests cover all literal matches, the original named return rule with its global substitutions, decoy nearby bins, missing/aliased transaction contexts, independent copies of all six prototypes, malformed/unsupported prototypes, the main-library worker-return resource rule, dynamic agent-scope reads and continued rejection of original launches. Browser diagnostics explicitly import the new module and source fixture; those diagnostic requests are reported separately from ordinary play. No physical controller or native traffic-motion verification is implied.

A later explicit boundary now resolves a declared original createAgent prototype and runs its resource load program, preserving the source and all remaining guards. This does not send an agent or add automatic traffic. [Original agent creation](original-agent-creation.md).
