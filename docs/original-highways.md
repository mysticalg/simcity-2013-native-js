# Original ordinary regional freeway

Version 0.2.17 renders the original ordinary freeway `017a430a` in the 512-metre display band outside the city boundary. It uses the regional (`0-paths.json`) bootstrap's authored 3D Bézier controls and path identities, translated by the city's original origin and sea datum. Played-city roads and copied regional curves are not used as alternate scenery sources. No raster-derived centerlines or replacement road artwork are introduced.

## Recovery

`tools/recover_highways.py` follows original path property `00b1b104:40e1c400:017a430a` to its static appearance and twelve component rows. Ten rows are textured ribbons, including two rotated retaining-wall ribbons; two are sweeps of the original `fe0cafe7` barrier model (12 vertices, six triangles). The runtime retains the original widths, scales, rotations, offsets, UV intervals/periods and model vertex/index data. Source property/model hashes and complete appearance tables remain in `assets/roads/highways/catalog.json`, which is not fetched during play.

The runtime descriptor is 3,920 bytes. It uses the two existing road atlases `a855c9a1` and `ca93f86d` without additional image requests, plus the already bundled `808b841c` retaining-wall atlas (93,879 bytes), loaded on first use. Texture objects for the freeway preserve negative/repeated UVs with their original image orientation. The original component texture declarations resolve; appearance-table override keys remain retained raw evidence rather than being assigned guessed material semantics. Normal maps and the full original road material/shader remain unfinished.

```powershell
python tools/recover_highways.py --game-root 'C:\Program Files\EA Games\SimCity'
python tools/make_asset_manifest.py
```

The installed packages are read-only. This command installs or downloads no game components.

## Browser reconstruction and limits

The browser groups ordinary-freeway records by original path identity, orders connected curves without joining unrelated branches, and carries longitudinal distance across each chain. It samples at up to eight-metre intervals, uses the authored elevation, and applies each component's original transform. The barrier's source Y range is normalized across each sweep step, with repeating V based on distance divided by its transformed model length. Ribbons retain their original period independently of `scale.y`. The path is not draped over the regional heightfield. Eight-metre tessellation, a 0.12-metre ribbon display bias, clipping, and generated lighting normals are explicit browser rendering adaptations; original adaptive tessellation and junction clipping are not recovered.

Triangles are clipped to four disjoint strips forming the surrounding band. XYZ and UVs interpolate at outer/inner boundaries, including vertical retaining-wall faces; no freeway faces are added inside the buildable city. The existing interchange model keeps its serialized transform. Four of the five regional interchange units have freeway endpoint alignment within one millimetre in the recovered data; Norwich Hills has a roughly 0.964-metre discrepancy at its original trim. The port does not nudge those native coordinates to conceal the unresolved junction treatment.

Only the ordinary freeway appearance is implemented here. Dedicated freeway bridge entries, railway appearances, tunnels, native turn restrictions, traffic agents, congestion, regional trading and the original simulation scheduler remain incomplete. Rendering the original network does not establish working native traffic or change the provisional live road-access graph. Players cannot construct/upgrade regional freeways through this addition.

## Performance and verification

The freeway renders in three atlas batches, without a simulation timer, polling or city-save state. Geometry is built on the first visit to an original layout and reused across public regions using that layout. Compact Float32 attributes and Uint16 indices for the ten shipped layouts total about 2.37 MB; the CPU cache is bounded to ten entries. Old GPU geometry is disposed when changing sites. First construction in a sampled local Node run took roughly 32–407 ms depending on layout, and the browser return visit verified a geometry-cache hit. These observations are not whole-game frame-rate guarantees. The build is part of city loading, not per-frame gameplay or per-click construction work.

Tests cover every component row, source model counts, branch/path identity, all ten layouts, bounds, unchanged source inputs, retained elevation/UV phase, exact clipped ring area, vertical boundary ownership and the known interchange trim discrepancy. Fresh-browser checks navigate three templates and return to the starting site, verify cache reuse and stable reported GPU memory, retain city-only resource overlays, and observe no idle draws, forensic-file downloads or city writes. Hosted checks use a fresh browser context without local installed files.
