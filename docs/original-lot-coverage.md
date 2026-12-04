# Original lot base coverage

Version 0.2.33 replaces forced opaque lot bases with the recovered default Alpha coverage path. It retains original palettes and grass stripes. The striped Town Hall lawn is present in the original diffuse atlas and was not recoloured.

The installed App shader resource `0469a3f7:40212002:00000002` samples the original **normal atlas**, then calls `baseGetAlpha(baseNormalMap, lotTexCoord, 4.0, 0.47f)`. Its default helper returns the sampled alpha. The browser previously discarded that value and assigned coverage one to every lot. The original normal atlas has nonopaque grass cells; its diffuse alpha has a different meaning and is not substituted for coverage.

`tools/recover_lots.py` now retains the default helper's exact source byte range/hash plus the original normal-sample call site's range/hash in `assets/lots/catalog.json`. The helper is appended to the existing small shader file, so there is no additional request or image. The material reuses the base normal sample for both coverage and normal lighting, preserving the existing number of texture samples. The original overlay helper adds its channel coverage over the base as before.

Three.js transparent compositing blends this coverage over the rendered terrain. Depth testing remains active; partial lot surfaces do not overwrite the ground's depth. This compositing is a browser adaptation. Native deferred terrain masks, the separate lot-lawn ground-colour calculation, per-lot SDF-base mode selection and complete native lighting remain unfinished. This is not a claim of pixel parity with the original game.

The local browser check compiles all 27 original lot materials, renders a civic/park scene with native coverage, forces opaque coverage for a comparison, then restores the native helper. The restored GPU image must match byte for byte. It observed 6,756 changed pixels at 800×500; both modes used 33 draw calls in that scene. A separate actual mouse construction check places and manually saves eleven original civic buildings/parks with normal starting cash, with no per-click writes. GPU resource counts stay stable after rebuilding the same scene, and the bounded idle check records no requests or city writes. These are local bounded measurements, not whole-game performance guarantees.

Construction costs, lot identities, source images, original colours, geometry, gameplay state, independent city clocks and five-minute region refresh/autosave intervals are unchanged. Existing cities acquire the corrected material when loaded; no city migration is required.
