# Original streetcar avenue

Version 0.2.29 adds High Density Streetcar Avenue to the ordinary road picker. Its installed Menu2 `1055f94b` references path `6fb8287e` through `d13bb4a6`. The appearance recovery now retains nine ribbons: five road/pavement ribbons and four original rail ribbons from nested component `355d03ea`. They use the existing pavement and roadway atlases plus original rail atlas `9842b1a9` (27,982 bytes, already shared with regional railway assets). No substitute rail art is generated.

Two rail strips use component `22a85d81` at lateral offsets ±4 metres; two use `dda28a94` at offsets ±3.5 metres. Their declared one-degree banking, mirrored scales, original UV intervals and authored elevation offsets are retained. The browser interprets that banking about the local along-road axis; the full original shader and native sweep/junction implementation remain unfinished. Tall retaining-wall rotations and unresolved model components remain recorded as unsupported.

Terrain projection now interpolates each vertex's height offset above the sampled terrain when clipping to the rendered terrain triangles. This preserves banked ribbons instead of flattening each triangle to its first vertex's offset. Vertex samples and projected segments are cached; adding roads reuses existing segments, and idle play does not rebuild the geometry. Streetcar roads add a third texture batch when present. This is a rendering adaptation, not native grading.

Original simulation path declarations give a construction unit cost of 30 simoleons, three car lanes per direction and a distinct one-lane streetcar handler (`a63ddc77`). These tables are retained in `traffic.json` with source receipts and the small live `traffic-runtime.json`. Existing routing respects handler eligibility. The source identity survives commands, manual server replay and saved city state. Price rounding still uses sampled straight length rather than native grading, bridges or earthworks.

The road selector, keyboard Q/E and controller X use the same six-entry inventory. The menu explicitly states that streetcar vehicle/service operation is unfinished. No moving trams, stops, dispatch, passenger trips, congestion or city-wide traffic parity are claimed by this update. Physical controller behavior is not established by software checks.

Recovery also records the installed Dirt Road menu `7dd8a627`, path `0984f4ed`, construction unit cost 2 and its lane/filter declarations. Its original appearance uses a model-based sweep; it has no supported horizontal ribbon surface. It remains excluded from construction until that geometry is implemented. The source installation is read-only.

Five-minute region refresh, independent city clocks, manual Save and optional five-minute autosave remain unchanged. No road edit is published per click.
