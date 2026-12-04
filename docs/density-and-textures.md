# Density growth and original surface detail

Version 0.2.39 adds representative original low, medium and high buildings for all three RCI sectors. Zoning starts at low density; larger buildings develop automatically when connected to an appropriate road, supplied with power and water, sufficiently occupied, and given space. Inspect shows the density, road limit, progress and blocking condition. Density follows road identity: High Density Street has two car lanes but supports high density.

The recovered density markers were checked against 49 named models within a census of 76 native RCI units. Four additional original models supply missing representative stages, bringing the runtime catalog to 31 assets. Their models, textures, unit properties and conversion receipts are in `assets/density/source.json`. Higher stages load on demand. This is not the complete original building variety.

Growth preserves the road frontage and can consolidate fully contained lots of the same zone. It cannot consume civic buildings, another zone, partially intersected lots, roads or unsuitable land. Existing buildings survive a road downgrade; further growth is restricted. Water/power, occupancy and tax conditions matter. All three sectors are exercised through both higher stages in simulation tests.

**The development scheduler remains a browser approximation.** The 120/240 simulation-minute progress periods, occupancy reset, demand and parcel expansion strategy are provisional. Original Happiness/Profit token production, native stochastic scheduling, complete parcel design and the complete economy are unfinished. Original models, footprints and population/job capacities do not establish simulation parity. The [EA manual](https://eaassets-a.akamaihd.net/eahelp/manuals/simcity-manuals_PC.pdf) describes road density limits and gradual development; it does not specify these provisional timings.

Building materials now use their previously omitted original slot-2 normal maps, preserving the existing original colour/palette textures. `assets/materials/building-normal-source.json` records the installed shader bytes, hash and source sampling formula. The browser reconstructs a derivative tangent frame because the exported model lacks the native tangent representation. Full original lighting, interiors, specular and night rendering remain unfinished. Unbuilt zones reuse the original lot atlas with a category tint; this overlay is a browser presentation, not a recovered original zone-overlay algorithm.

## Saves and compatibility

The explicit Save batch carries `development: 1` once. The server enables the matching growth policy before replaying commands. Old tabs without the flag retain legacy parcel selection, and revisions protect against stale saves. Growth progress and the policy survive compact region snapshots. A visitor preview no longer advances an unsaved local city clock.

There are no new region writes or polling timers. Regional summaries still refresh every five minutes and during region browsing. Autosave remains optional, off by default, and every five minutes when enabled. Manual Save retains the 2 MB proxy/API repair from 0.2.38.

## Verification

256 automated tests pass, including all sector stages, blocked growth, source hashes, compact snapshots, old-tab replay, new-policy server replay and idempotency. An actual local owner browser flow used mouse construction and normal speed controls: four low homes became two medium buildings, then one high building. One explicit Save replayed the same state, with a maximum browser/Node floating-point difference of 4.34e-19 in angles. No automatic city writes occurred.

All 31 original catalog models compiled without WebGL errors. A controlled texture comparison changed 6,980 pixels with original building normal maps and 3,773 pixels with zone textures; both restored exactly and normal maps added no draw calls (20 before/after). Idle drawing, idle requests and city writes were zero in that diagnostic. These are bounded scene checks, not a guarantee for every city or device.

The new high-density RCI scene measured about 60 FPS during camera motion on Chrome / RX 580, 1600×1000 at pixel ratio 1 (20 draw calls, 197,497 triangles). The existing 11-civic-lot scene also remained about 60 FPS. Visitor previews stayed frozen even at a requested 10× speed.
