# Original regional surroundings

Version 0.2.16 adds original regional ground around the playable city square. `tools/recover_surroundings.py` reads `SimCity_RegionTerrain0.package` without modifying it, resolves the shared F0 tile grid, and samples original 8-metre data at a bounded 16-metre display spacing. Each of the ten unique city layouts has a 512-metre-wide ring outside its 2,048-metre buildable square. Site origins and the original sea datum are retained. Fractional source-grid positions use bilinear sampling before Float32 serialization.

Each ring file is 84,480 bytes: only the 21,120 outer-grid heights are stored. The omitted interior already comes from the city's own terrain. Source tile TGIs/hashes, sample settings and output hashes are retained in `surroundings-source.json` beside each template; these evidence files are not requested during play. The extraction command is:

```powershell
python tools/recover_surroundings.py --game-root 'C:\Program Files\EA Games\SimCity'
python tools/make_asset_manifest.py
```

Run this after regenerating the region manifests. No game components are installed or downloaded by the extractor.

## Rendering and cost

The render mesh has 21,632 vertices and 41,472 triangles, with no faces inside the buildable city. The inner seam includes every existing 8-metre city-edge vertex; its height comes from the current city terrain, including the current city field's clamped outer row. This is an explicit browser seam adaptation, not native terrain LOD or road grading. The original serialized regional heights remain unchanged. Each non-seam outer vertex uses the recovered regional sample.

The ring uses the original regional soil/forest/groundwater ecology already loaded for region browsing, translated into city coordinates. It shares the four dirt/grass/cliff/sand textures with the city material. Only its ecology texture and normal texture are additional GPU textures. Ring meshes and their owned textures are disposed on city replacement; shared city detail textures remain owned by the city material. Water display extends to the ring's outer bounds. Native water rendering, forests, dedicated regional bridges/rail/tunnels and terrain beyond the 512-metre band remain incomplete. Version 0.2.17 adds [ordinary freeway ribbons and barrier sweeps](original-highways.md).

The ring takes one additional ground draw call when rendering. It is constructed on site changes, has no animation timer, and produces no idle draws. The existing site cache reuses its height download when returning to the site; its content hash supports browser caching across unchanged releases. These bounded observations do not prove whole-game frame rate.

Construction, cursor terrain picking, city clocks, city serialization, region synchronization and save timing are unchanged. Resource overlays remain confined to the city's own map fields; the surroundings continue to display original ground. This does not add native regional traffic or trading.

## Validation

CPU tests cover all ten site files and source receipt hashes, every rendered city-edge vertex, finite heights, positive face winding, ring area, absence of inner-city faces, and boundary/shared-edge counts. Browser checks navigate between Cape Trinity, Sunrunner Bay and Whitewater Valley and return to the starting city. They verify original resource loading, shared detail textures, stable reported GPU memory, height-cache reuse, the one-call/41,472-triangle increment, city-only overlays, no forensic data requests, no idle draws and zero city writes. The original interchange is visually checked against the recovered surrounding ground. Physical-controller behavior and native simulation parity are not established by these checks.
