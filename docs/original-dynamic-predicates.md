# Original dynamic resource predicates

Version 0.2.23 extends the shared bin substitution primitive with compiled modes 3 and 4. These resolve original runtime resource comparisons, rather than leaving placeholder amounts in rules. This is native interpreter work; automatic commuter dispatch, routing, utility scheduling and city-wide simulation remain unfinished.

## Readable/compiled matches

`tools/recover_dynamic_predicates.py` reads the installed source and compiled packages without modifying them. It expands only the known single-parameter `VillainBase_TestFullOfCriminals` macro, using its eight actual `create` arguments. It verifies the exact command sequence, generated rule names, dynamic operand row and success/failure IDs. This is not a general ArgScript compiler.

| Original command | Compiled substitution | Execution |
| --- | --- | --- |
| `global Temp atMost DrVuHenchman_Max@local` | Source scope 0, target scope 3, mode 3, target flags `33` hex | Read the local source amount N and replace the target output with `-(N+1)`, preserving its input. This makes the existing exclusive upper-bound predicate inclusive of N. |
| `connected NeighborTotalCells atLeast CriminalsIncarcerated@local` | Source scope 0, target table 1, mode 4, target flags `41` hex | Read the local source amount N and set both target input and output to N, requiring availability without net consumption. |

The first command comes from `HeroesAndVillains-Scripts_257365692.package` and matches eight generated records in `HeroesAndVillains-Scripts_277156632.package`. The second is in readable Paris script `2fb4aff8` and matches compiled patrol rule `ea76be7a` in `SimCityDLCParis-Scripts_276985846.package`. Installed revisions are not assumed globally equivalent. Per-case source TGI/hash, expanded commands, compiled-library identity, original rule fields and exact eight-byte dynamic rows are retained in `assets/rules/dynamic-predicates-source.json`.

The original patrol still has connected-unit mode `80000000`, two agent tests and its handler, schedule and property specialization. Those fields are retained. Resolving one predicate does not establish a connected target, bypass the agent tests or execute the patrol.

## Shared bounded implementation

`substituteBinOperand` in `src/bin-rules.js` implements the four established modes: input replacement (0), output replacement (2), inclusive upper limit (3) and equal input/output threshold (4). Unit and global specializers share it. Dynamic reads still occur against the explicit original scope before any resource writes. Unit transaction reads retain their separate `agent` context; ordinary nearby state is not substituted for it.

Nonnegative integer values up to `INT32_MAX` are supported, except mode 3 at `INT32_MAX`: that would encode `INT_MIN`, whose exact native signed-boundary behavior remains unverified and guarded. Unknown modes, malformed raw flags, absent source bins, invalid slots, unsupported property/actions and incomplete contexts still fail. No guessed capacity or missing amount is introduced. The original definition remains unchanged while a copy receives the resolved operands.

Main-library counts are substitution rows, not implemented rule counts: UnitRules contain 64 mode-3 rows and 562 mode-4 rows; GlobalRules contain four mode-3 and twelve mode-4 rows. The full sixteen global records are retained with the original main-library hash. Their explicit resource comparisons can now run through the existing global executor when all required state is provided. This does not schedule them or implement their producers. Some source resources have no bootstrap observation and remain unavailable rather than being defaulted to zero.

## Original examples and limits

The eight macro-expanded `atMost` rules accept amounts below and equal to the current source limit, reject one above it, leave both source and checked bins unchanged, and return their original branches. Tests also cover a zero limit and guarded signed extremes.

Global rules `1361f251` and `c010ea52` resolve their original upper/lower comparisons using observed resource `22762f92` amount 90 and source limits 160/30, all with original capacity 359. Both pass without changing any amount. Explicit diagnostic changes to 161 or 29 select the corresponding original failure branch. These numeric observations are not given an unverified semantic name.

Turbine rule `61f012d8` now resolves its source amount into the original equal-input/output check and contribution replacement operands. Its resource step can now execute against one explicit reciprocal source link; multi-target dispatch and the remaining chain are still guarded. No production timing or wind animation is fabricated. [Bounded connection execution](original-connected-scope.md).

All checks are against installed data plus the established serialized substitution contract. There is no new gameplay trace from the current executable. Tests and browser diagnostics establish the bounded implementation, not full native simulation parity. The larger evidence document is not requested by ordinary play. The shared helper uses already-loaded code and adds no request, timer, per-frame simulation, region sync or automatic save. Manual Save and optional five-minute autosave are unchanged.
