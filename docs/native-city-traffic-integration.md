# Native city traffic integration

Version0.2.76 creates and moves original construction vehicles and incoming residents' cars in a normal Cape Trinity city. The production factory uses the city's original regional Units, global controls, maps, residential construction rules, actual road graph and target registries. It does not insert decorative actors, routes or inventories. Walking Sims and complete native city simulation remain unfinished.

## Verified city and save behaviour

An isolated browser city at original Cape Trinity site1027 used ordinary road and residential placement commands. Original actors moved and two original model/texture groups rendered. A manual shared save returned revision1 and preserved both actors still active at that checkpoint. Reload restored the native snapshot exactly. With API requests unavailable, the same cached city restored, retained an offline edit through another reload, and automatically saved the pending edit after reconnection. These checks used an isolated in-memory server and did not change player cities.

A continuous normal-city check completed36,000frames/1,200core ticks without errors, using ordinary placement commands. The original resident-intake chain filled the home's own worker capacity from0 to4; all three actual Vehicle transactions subsequently cleaned up. A separate check built a road during a genuine trip, preserved the current graph and exact mid-junction state through reload, then advanced two restored worlds identically. These checks do not establish every journey or supported road topology.

## Source and production owners

- The original outer frame updates the core, registered handlers and Units before updating road signals once at frame end. Fractional clock storage is saved, alongside integer ticks.
- `NativeWorkerRoadRuntime` connects actual road and driveway graphs, sink targets, contexts, path heaps, admission, queue planning and movement.
- Original construction Signals receive their scene row before forwarding the same transaction to Vehicle. The recovered construction truck meshes and textures are bundled with the frontend.
- Signal initialization, phase requests and timer updates use captured original constants and per-road configuration. No extra simulation timer or network motion loop is added.
- Junction priority uses actual UInt16 tickets, lane occupancy, public/secondary queues and source crossing masks. The crossing-mask verifier executes the matching installed CRT's original `atan2` implementation.
- The original world frame plans primary and secondary queues before private queues, moves them in the same order, then commits primary, secondary and private poses. Secondary pose results do not invoke primary queue retirement.

The checked-in numerical fixtures cover original code outputs and explicit owner boundaries. The fixtures and browser runtime contain no executable, process dump or emulator. Test-only state is not used to manufacture live traffic.

Original Vehicle creation copies unwritten stack storage. Fresh browser actors use an explicit deterministic zero-backing policy before the unchanged original constructor; this is a browser host input, not a recovered original numeric default. Written and saved values remain owned by their existing actor. [Allocation evidence and compatibility limits](native-car-allocation-policy.md).

## Preservation and current limits

The browser keeps durable local recovery of native state. Cloud publication remains manual or opt-in five-minute autosave, with autosave off by default. Region refresh remains five minutes. Frame updates do not publish individual cars or plops.

Large native checkpoints use IndexedDB with ordered, atomic local commits. The existing guest/revision/generation rules still govern recovery; older localStorage checkpoints remain readable. A fresh-browser check retained the real3.9MB city base, pending native progress and idempotent retry through reload, beyond the old localStorage quota, and rejected a failed write without replacing the prior checkpoint. This local storage creates no network synchronization.

New rule/resource identities append after saved ordinal mappings. Existing transaction, target and inventory references retain their previous meaning. Missing source ownership is rejected rather than silently dropping cars or refilling resources.

Pre-traffic published saves have none of the five native owner fields. Their first activation creates the selected site's original owners while preserving every existing road, lot, cash, tax, time and identifier. Partial native saves are never treated as fresh or refilled. A read-only copy of an existing55-road/398-lot city retained all player fields and an exact native save/reload. Bounded caching of repeated geometric projections reduced measured first activation from15.8seconds to5.5seconds on the test machine; original query results remain unchanged. Checkpoint requests allow30seconds for validation, without adding uploads or changing the five-minute intervals.

Road graph replacement while trips are active currently uses a temporary browser storage policy: keep current trips on their exact retained graph and queue the changed graph until genuine Vehicle trips drain. This is not original immediate road graph mutation fidelity. A visible status message identifies pending graph adoption.

Demolition, replacement and density changes that require unintegrated native residential retirement are refused before charges or state changes. Complete original retirement is still being connected; preserved cities are not automatically reset.

Walking requires genuine household intake and worker production as well as the Pedestrian handler's public/private movement owners. Existing pedestrian component tests and recovered appearance assets do not prove walking Sims in an ordinary city. Unsupported regional source branches, complete service journeys and original-game parity remain ongoing work.

## Workplace-route movement checkpoint (0.2.78)

The production Vehicle handler now receives the captured original71F860 local curve basis. Record movement preserves a stopped lane-change angle through canonical nonenumerable actor views, advances ongoing lane changes before junction travel, and retains the original moving turn flag until its actual stopping threshold. Source comparisons cover1024 whole junction movement/pose compositions,512 ordinary movement/pose compositions, and240 original stopped-route prefixes.

The stopped timer prelude follows7339E0 before speed integration: reset the expired timer to5, release nonempty reservations through the existing7242D0 owner, then initialize the actual route cache with flag0. Entry/junction flags skip route rebuilding as in the source. Unsupported route owners still fail before mutation. No actor, trip or worker stock is inserted.

In the development workplace integration, these changes allow the original gas station construction chain to reach a genuine worker vacancy after1322 frames. That workplace rule integration and walking are not activated by this release. The published change improves existing Vehicle journeys and retains the same save schema and network intervals.
