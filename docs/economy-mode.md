# Economical region play and saving

Regional snapshots refresh every **five minutes**, plus explicit entry to the region screen. Small ownership notifications update claim availability. Nine public Cape Trinity instances and one Sunrunner Bay instance provide 29 sites from two original templates. Instances share cached assets.

Each city has independent pause and speed controls. Its draft simulation and construction stay in the browser until **Save city** or optional **Autosave (5 min)**, off by default. Saving publishes a validated action/tick batch with revision and retry checks. There are no per-click or per-plop saves. Preview, reconnect and visibility changes do not publish a draft. Closing/leaving with pending work warns before discarding it; unsaved drafts are currently held in memory.

All WebSocket watches are read-only, including legacy active watches. There is no server simulation clock or periodic city checkpoint writer. Only an owner command/save publishes simulation time and edits; subscriptions, unsubscription and disconnect cannot modify saved city state.

The renderer retains unchanged geometry, batches streets by material, draws on demand at up to 30 FPS, uses pixel ratio 1 and updates shadows on geometry changes. Region overviews also draw on demand, batch context roads and release old graphics when templates change. Only the selected overview and entered city's terrain/ecology are downloaded. Original model downloads are deferred until entering/previewing a city. Shared ground textures and immutable content-hashed URLs avoid repeated asset transfers. Nginx compresses text and terrain fields at a low compression level.

Live routing metadata is 4,220 decoded bytes (731 compressed bytes in a fresh hosted check). Larger source receipts and unused commuter/destination research files are not fetched during normal play. These checks cover empty/current development cities, not full populated-city performance or physical-controller behavior.

The five-minute interval is the user's requested economy policy. Original commuters, regional trading/services, great works, weather and complete GlassBox execution remain unfinished. Growth, occupancy, utility allocation, happiness and several scheduling details remain provisional. See [region templates](original-region-templates.md), [traffic recovery](original-traffic.md) and [destination contracts](original-destinations.md).
