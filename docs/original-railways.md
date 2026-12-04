# Original ordinary railway track ribbons

Version 0.2.18 adds the four original visible track ribbons from ordinary railway entry `7b7a0394` in the regional terrain band outside the city. The source is the regional `0-paths.json` bootstrap's authored 3D curves and path identities. Geometry is translated by the original site origin and sea datum, not inferred from an image or draped over the terrain. Sunrunner Bay has no curves using this ordinary railway entry; no ordinary-track assets are fetched for that template. This is not a statement that the original region has no other transport types.

## Source and unfinished components

`tools/recover_railways.py` follows `00b1b104:40e1c400:7b7a0394` through the static appearance and compound `5e08f865`. It retains the source transform chain for rows `3/0` through `3/3`, including leaf components `386760a5` and `3ed11e04`. The original atlases are `9842b1a9` (256 by 64, 27,982 bytes) and `e3fb6584` (64 by 64, 4,907 bytes). No substitute track or sleeper artwork is used.

Four other leaf rows remain unresolved and are retained in `assets/roads/railways/catalog.json`: the two foundation/model sweeps under a compound roll, and two rows without a component diffuse declaration whose appearance-table material resolution is unverified. These are recovery limitations, not evidence that the user must install additional game components. The source file retains property hashes, raw appearance tables, fallback references and specific reasons; it is not fetched during ordinary play.

```powershell
python tools/recover_railways.py --game-root 'C:\Program Files\EA Games\SimCity'
python tools/make_asset_manifest.py
```

The extractor reads the installed packages without modifying them and installs/downloads no game components.

## Rendering behavior

The renderer composes each leaf transform followed by its ancestors. In particular, the compound scale `[1,21,2]` must not be flattened ahead of the leaf rotation, because nonuniform parent scaling changes the edge height after rotation. Source rotations, scales, offsets, UV endpoints and path elevations are retained. The source ribbon UV period remains `worldSize.y = 8` metres; multiplying it by the compound's scale Y would stretch the sleepers by 21. CPU tests independently compare the composed edges with Three.js affine matrices.

The shared regional renderer orders curves by their original path identity, samples at bounded eight-metre intervals, and clips triangles to the same four strips outside the buildable square. Compound affine placement, tessellation, a 0.12-metre display bias and generated lighting normals are browser rendering reconstruction, not a claim that the full native extrusion engine has been recovered. Original terrain deformation/rail foundations and native material behavior remain incomplete; local ground occlusion or gaps can remain. No authored elevation is silently lifted to hide these differences.

Only these ordinary track ribbons are added. Dedicated railway bridges, tunnel entrances, foundation sweeps, stations, signals, train inventory/spawning, traffic transactions, regional trade and native scheduling remain unfinished. The live provisional road-access graph and city simulation are unchanged. This addition does not provide train construction tools or moving decorative trains as a substitute for original traffic behavior.

## Cost and validation

The two atlases total 32,889 bytes and load once when a matching ordinary path is present. The compact appearance descriptor is separate from the forensic catalog. Rendering uses two additional atlas batches and no simulation timer. Derived geometry is built on a layout's first visit, reused across public-region instances, and stored in a cache bounded to ten original layout entries. Old GPU geometry is disposed on site changes. Compact attributes/indices for all eight nonempty shipped layouts total about 0.25 MB. A local sample took roughly 4–93 ms for initial geometry construction; these are bounded observations, not whole-game frame-rate guarantees.

Tests cover source rows and image dimensions, independently composed transform edges, original sleeper UV spacing, source-input preservation, all ten layouts, clipped bounds and the two empty ordinary-rail layouts. The shared renderer refactor was also compared with v0.2.17: all ten freeway layouts retained identical Float32 attributes and indices. Fresh-browser testing starts with Sunrunner Bay to prove no railway asset requests there, visits Cape Trinity and Whitewater Valley, then returns to the first rail site. It checks visibility at the authored elevation, atlas/profile request counts, geometry-cache reuse, stable reported GPU memory, no forensic requests, no idle draws and zero city writes. Physical-controller behavior and original train simulation parity are not established by these checks.
