# Native city traffic integration

The development branch now creates and moves original construction vehicles and incoming residents' cars in a normal Cape Trinity city. The production factory uses the city's original regional Units, global controls, maps, residential construction rules, actual road graph and target registries. It does not insert decorative actors, routes or inventories. Walking Sims and complete native city simulation remain unfinished.

## Verified city and save behaviour

An isolated browser city at original Cape Trinity site1027 used ordinary road and residential placement commands. Three original actors moved and two original model/texture groups rendered. A manual shared save returned revision1 and preserved all three actors. Reload restored the native snapshot exactly. With API requests unavailable, the same cached city restored, retained an offline edit through another reload, and automatically saved the pending edit after reconnection. These checks used an isolated in-memory server and did not change player cities.

A separate normal-city check built a road while a genuine trip was active. The car continued on its retained graph, entered an original temporary junction curve, and preserved its queue, route, ticket, random state and movement across save/reload. Two independently restored worlds then advanced identically. This does not establish completion of every journey or supported road topology.

## Source and production owners

- The original outer frame updates the core, registered handlers and Units before updating road signals once at frame end. Fractional clock storage is saved, alongside integer ticks.
- `NativeWorkerRoadRuntime` connects actual road and driveway graphs, sink targets, contexts, path heaps, admission, queue planning and movement.
- Original construction Signals receive their scene row before forwarding the same transaction to Vehicle. The recovered construction truck meshes and textures are bundled with the frontend.
- Signal initialization, phase requests and timer updates use captured original constants and per-road configuration. No extra simulation timer or network motion loop is added.
- Junction priority uses actual UInt16 tickets, lane occupancy, public/secondary queues and source crossing masks. The crossing-mask verifier executes the matching installed CRT's original `atan2` implementation.
- The original world frame plans primary and secondary queues before private queues, moves them in the same order, then commits primary, secondary and private poses. Secondary pose results do not invoke primary queue retirement.

The checked-in numerical fixtures cover original code outputs and explicit owner boundaries. The fixtures and browser runtime contain no executable, process dump or emulator. Test-only state is not used to manufacture live traffic.

## Preservation and current limits

The browser keeps durable local recovery of native state. Cloud publication remains manual or opt-in five-minute autosave, with autosave off by default. Region refresh remains five minutes. Frame updates do not publish individual cars or plops.

New rule/resource identities append after saved ordinal mappings. Existing transaction, target and inventory references retain their previous meaning. Missing source ownership is rejected rather than silently dropping cars or refilling resources.

Road graph replacement while trips are active currently uses a temporary browser storage policy: keep current trips on their exact retained graph and queue the changed graph until genuine Vehicle trips drain. This is not original immediate road graph mutation fidelity. A visible status message identifies pending graph adoption.

Demolition, replacement and density changes that require unintegrated native residential retirement are refused before charges or state changes. Complete original retirement is still being connected; preserved cities are not automatically reset.

Walking requires genuine household intake and worker production as well as the Pedestrian handler's public/private movement owners. Existing pedestrian component tests and recovered appearance assets do not prove walking Sims in an ordinary city. Unsupported regional source branches, complete service journeys and original-game parity remain ongoing work.
