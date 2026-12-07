# Original residential move-in intake bindings

The historical `home-completion.json` filename and its root/sink API remain for compatibility. Its installed bindings are **resident move-in intake**, not construction-finished callbacks. The 18 residential catalogue buildings have nine wealth/density sink combinations. The previous extractor selected only `bbaad3d0`, omitting low/high-density W1 homes and all W2/W3 homes. Each building already references its own original intake rule.

| Wealth | Density1 sink | Density2 sink | Density3 sink | Attached root | Worker resource |
| --- | --- | --- | --- | --- | --- |
| 1 | `bbaad3d3` | `bbaad3d0` | `bbaad3d1` | `ed171d40` | `c34ce87f` |
| 2 | `cda8b190` | `cda8b193` | `cda8b192` | `ed171d43` | `c34ce87c` |
| 3 | `a7a63709` | `a7a6370a` | `a7a6370b` | `ed171d42` | `c34ce87d` |

`recover_home_completion.py` resolves inherited Unit properties, ordered enabled bundles and aligned sink/rule/key columns from the installed packages. It matches the three confirmed attached roots and retains each actual sink and bundle. The result contains 18 assets, nine effective sink definitions and 94 rules in the unbound continuation closure. All 74 earlier rules and four earlier asset operands remain unchanged. New consumers must resolve the asset's own binding and `sinks` entry.

The tests explicitly supply each sink's predicate as scenario input and execute its unbound continuation, reaching worker-refill rules `337a4d2f`, `337a4d2c` or `337a4d2d`. Every catalogue home fills its declared worker capacity without a hand-seeded worker amount. These tests prove the intake program; they do not prove how live gameplay reaches its predicate or delivers an incoming transaction.

Original UI constants identify required bit 22 as Vacant and bit 30 as EnoughDesirability. All nine sinks exclude UnderConstruction 16 and Foundation 13, among other conditions. Native construction is separate: actual `5d5ef1fe/fd/ff` bundles schedule construction transactions, and delivery sink `9654c8ab` advances progress into `ba30f7ba/b9/bb`, which sets Vacant and EnoughDesirability and clears UnderConstruction. The browser's provisional `grown` timer does not establish this lifecycle and **must not invoke the intake root**.

The city-level incoming-resident dispatcher, real construction scheduling/delivery, flag-event ownership and bound forwarding remain separate integration requirements. Reloading or periodically filling households is not justified. This asset alone does not enable visible traffic or walking Sims. See [native-residential-create.md](native-residential-create.md) for the distinct original creation registrations.
