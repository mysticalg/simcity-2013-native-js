# Original building lot surfaces (0.2.5–0.2.6)

Version 0.2.33 adds recovered default base coverage from the original normal atlas, replacing forced opaque bases. See [source and browser-compositing limits](original-lot-coverage.md).

`tools/recover_lots.py` resolves each bundled Unit's effective non-sim visual property record and verifies that its model identity matches the catalog. It exports 11 lot definitions and ten deduplicated original PNG images (shared diffuse atlas plus masks), with original DBPF TGI/package/hash and decoded-image receipts. The 0.2.5 diffuse asset set is approximately 1.59 MB, cached by content hash and deferred until city entry with the existing model loader.

Native inputs include lot size `0ccb7fc8`, overlay offset `0ccb7fc9`, texture period `0ccb7fd0`, atlas/mask references `0ccb7fd4/5`, four `0d02d586..589` colors, and `0d7af042..049` border colors/widths. Base tile selection follows the available native consumer reference: explicit `0ccb7fd6`, otherwise the rounded min-UV formula from `0ccb7fd2/3`. The wind plant retains size 112×112, overlay offset [4,46], period [10,10], base tile 4, atlas `a0da9e6c` and mask `5b940350`.

The installed App shader resource `0469a3f7:40212002:00000002` supplies `overlayBlendSDF`'s `addOverlay` helper. Extraction records its exact byte range/hash, translates vector/saturate/literal syntax into GLSL and hashes the exported result. The runtime shader uses the original smoothstep thresholds and channel/border priority cascade. Authored overlay colors replace covered diffuse regions rather than multiplying atlas color into them. Uncovered regions sample the selected repeated base-atlas tile. The current Three.js lighting/roughness and color-management setup remain a reconstruction.

Grown buildings now receive these surfaces instead of transparent category-colored rectangles. Unbuilt zones keep their zone colors. Lot planes use authored local dimensions/offsets and the placed building's rotation, with existing terrain draping. They reuse per-asset materials and dispose rebuilt geometry without disposing shared textures/materials. This does not reproduce the full native placement/collision coordinate pipeline, grading, terrain masks, complete native lighting, environmental effects or secondary-unit ground placement. Existing lot saves and construction rules are unchanged.

Browser QA renders every supported material, catches WebGL shader errors, checks rotated and unrotated lots, confirms no lot downloads before city entry, verifies stable geometry/texture counts after a rebuild and zero idle draws. The complete-catalog render is a diagnostic scene, not a claim that every building type was constructed through gameplay. A separate wind/water plop check exercises construction and one explicit Save batch. No background saves or sync timers were added.

## Original normal atlas and authored relief (0.2.6)

All supported lots reference the same original normal atlas `60e7805d` through `0d0082f1`. Its decoded 1024² PNG adds approximately 1.82 MB once, shared across all eleven materials and cached by content hash. Normal data stays in linear/no-color space. The extractor attempts lossless PNG optimization but retains the smaller byte stream; it does not resample or quantize the source image.

The extractor also retains signed channel and border height vectors `0d02d58a/b`, defaulting absent vectors to the reference's zero values. It translates and records separate original shader receipts for `overlayGetAlphaAndIndex`, `addOverlay` and `overlayGetHeight`. The first chooses authored channel/border normal-pattern indices with the original priority and thresholds. Runtime samples the selected 4×4 atlas cell, unpacks XYZ with the native `*2 - .9985` expression, and adds the source quarter-mask-texel height gradient using blur width 7. The result blends with the native base-cell normal using source overlay coverage.

The base diffuse and normal samples use explicit unwrapped UV gradients, following the native tex2Dgrad path, so repeat seams do not force a false coarse mip level.

The tangent-frame application is adapted to the current Three.js terrain-draped plane basis. Exact native basis/placement conversion, grading, base-alpha terrain blending, lighting and environmental effects remain unfinished; this is not a pixel-parity claim. The update changes shading only, not geometry height, simulation inventories or saved city state.

Browser QA temporarily replaces the original atlas with a flat image of identical dimensions. With transient UI hidden, the rendered image changes; restoring the original reproduces the original screenshot exactly. All eleven materials compile without WebGL errors, reuse one extra texture, retain stable GPU resource counts across rebuilds and add no idle draws or city writes. The existing construction/save checks remain relevant because lot geometry and save formats are unchanged.
