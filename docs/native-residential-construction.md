# Native residential creation and construction

The residential lifecycle now has a checked path over actual City-owned local inventories, global bins, map fields and Unit lifetime storage. It does not use the browser's provisional `lot.grown` flag to create residents.

`NativeUnitPool` is the original Unit allocator family, separate from transaction/zoning `NativeGenerationPool`. Complete `005ea3a0` appends zero words to the two stamp arrays for a new slot or pops the LIFO free stack. Post-FillFromProps instructions `005e6782..005e67a6` increment both words and copy the actual core tick into Unit `+368`. Complete cleanup `005dc710` resets the Unit and pushes its slot without incrementing stamps. The verifier executes these original instructions for 240 scenarios, including distinct stamp arrays and unsigned wrap. Unit vector construction/reset and preallocated storage remain explicit providers; this is not a claim of the full `005e66e0` body.

Fresh City unit owners can initialize an empty pool. Restored legacy owners retain an absent pool, unknown flags and unknown runtime references. Snapshots preserve both stamp arrays, free-stack order, current property selectors and stale queued event stamps. Duplicate active runtime slots or references that disagree with the owned pool are rejected before restore commits.

`placeFreshNativeResidence` follows the ordinary `005ea910` logical admission sequence: the `005d4bd0` definition-global gate, source absence of alternate creation property `08635e16`, allocation/initial declarations and stamp setup, initialized Unit slot-0 eligibility through `00620a60`, then the complete postallocation `005e6540` slot-0/slot-1 programs. It requires a real rejected-Unit reset owner. A failed Unit eligibility query retains the incremented stamps and releases the slot, returning `-3`. Unsupported browser execution is not converted into success.

`00620a60` itself is **not a preallocation routine**: it reads an already initialized Unit and can query different event slots. `005ea7f0` is an allocate/query/free probe; ordinary `005ea910` uses slot 0, while upgrade `005eace0` queries slot 2. The existing postallocation-only adapter remains separately named `allocateFreshNativeResidence` for supported callers; it does not claim ordinary admission.

On the actual fresh Cape Trinity maps, the three initially available low-density W1 house variants pass ordinary slot-0 admission. Medium-density Chicago fails original rule `c86472ea`, which requires resource `22fa2898` in its placement region. The map is not filled with invented availability to bypass this gate. Static source recovery identifies attached periodic producers `1b94d5af/ae` on medium/high-density residential, commercial and industrial bundles; their broader growth/publication path remains separate work.

The installed construction catalogue retains all 18 home families, their true appended binding indices, source periodic indices, 21 construction programs, three original truck prototypes and completed-state graphics property sets. All 18 have constructor/finalizer active byte 1, inactive byte 0 and no alternate creation property. All three trucks lack Boolean `0addb13f` in both simulation and visual properties, giving the native zero inventory-delivery byte.

| Stage | Original owner |
| --- | --- |
| Foundation and initial construction inventory | Fresh slot-1 roots `6f51dacc` / `2d28528d`; actual flags start at zero |
| Scheduled construction start | Attached `427e0347/44/46`, actual caller clock and initialized periodic state |
| Progress delivery | Signal handler `34f64dcd`; `00751a50` selects source-Unit receivers, `007518a0` performs core eligibility/delivery before elapsed advancement |
| Progress program | Sink `9654c8ab` invokes `499de959/5a/58` and its actual bound continuations |
| Bound forwarding | `005db530` queues kind 3; `005e5d20` rebinds the same transaction and handler |
| Completion | `ba30f7ba/b9/bb` or their original fallbacks set Vacant 22 / EnoughDesirability 30, clear UnderConstruction 16, consume the local truck token and load the same transaction |
| Incoming residents | Distinct move-in intake sink/root `ed171d40/43/42`; a real incoming emitter is still required |

The twelve actionful construction programs match 240 original `006201e0` / `0061e6f0` executions, including original dynamic operands, flags, local/agent inventories, startup/bound queues and transaction allocation. Signal initialization/update match 320 complete original routine executions. Core delivery, forwarding and shared lifetime advancement have their own unchanged-native execution references.

`NativeResidentialWorld` composes these operations over the same City, UnitPool, core, transaction pool and common-record table as other transport handlers. Signal's initialized/active list is one per-handler array; only common records are shared with Vehicle. `place`, `runPeriodicRoot`, `stepSignals`, `dispatchDeferred` and `dispatchUnitEvents` have explicit caller boundaries. The world has no independent timer. It requires real registry indices, sink registration, current Unit entry state, event/sound consumers, cancellation and shared core persistence owners rather than substituting answers.

The actual City integration check now admits a low-density home through the ordinary gates, creates it through the complete creation programs, advances its two original Signal progress deliveries through actual core delivery and forwarding, reaches Vacant, and hands the carried original truck transaction to the Vehicle boundary. Unit references come from the actual City-owned pool; worker inventory remains zero. The registered core table/entry interfaces and caller clock are explicit bounded scenario providers. This does not establish rendered truck movement or full browser scheduling.

Construction sound records use the explicit `dispatchSoundEvent(event, {rule, success, applied})` observer. Original aliases and zero/optional exclusions remain checked. Required sounds are not silently treated as successful playback. The ordinary UI observer and the original failure-sound observer's success-table selection remain separate.

Remaining production integration includes persistent shared core/handler state, actual periodic and queued Unit-event phases, incoming move-in emission and workplace creation/registration. Until genuine intake occurs, creating or completing a home must not seed residents or workers. Reload and `grown` are not intake events.
