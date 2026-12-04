# Recovered road surfaces

`tools/recover_roads.py` reads the installed Game, Graphics and App DBPF packages without modifying them. The bundled `assets/roads/catalog.json` records property-resource TGI identities and SHA-256 receipts, inherited appearance components, offsets, rotations, scales, ribbon dimensions, atlas UV intervals and decoded original diffuse images. OpenSCP's MIT-licensed format implementation was used as a reference; its attribution remains in `third_party/OpenSCP`.

The four avenue entries used by the three Cape Trinity city bootstraps have five supported horizontal ribbons and a 48-metre surface span. Low-density streets have three supported ribbons spanning 24 metres. Native original lane/median and pavement atlases are shared by two material batches. Repeat length uses the component's world-size Y field, independently of scale Y. Longitudinal UV phase continues across consecutive bootstrap segments of the same entry.

The city renderer now uses these ribbons. New player streets identify the recovered low-density street entry, and parcel offset and road clearance use the same profiles on the client and server. Older roads lacking an entry use the low-density street profile. Existing player buildings are preserved; buildings placed beside the former narrow placeholder roads can overlap the corrected wider surface and may need rebuilding. No automatic relocation occurs.

This is incomplete recovery. Curves still use sampled chords, ribbons drape over sampled terrain, joints are not the original junction geometry, and model sweeps, retaining walls, original road shaders, normal maps, grading and bridges remain unfinished. Original base construction unit costs have since been recovered in [traffic recovery](original-traffic.md). Exact cost rounding, the small road/parcel gap and road-access distance remain provisional. This does not implement the original traffic agents or regional trading simulation. Original unsupported components are recorded rather than presented as implemented. Dirt-road model geometry is not implemented.

Road geometry rebuilds only when the road layout changes. Runtime loads only the two horizontal-ribbon atlases after entering a city, with content-hashed asset caching. The city save policy remains explicit Save city or optional five-minute autosave, off by default.

## Construction choices (0.2.2)

Construction now accepts five recovered ordinary path entries: Low Density Street `13e5fc33`, Medium Density Street `22a85851`, High Density Street `f8900236`, Medium Density Avenue `e5ce83a6` and High Density Avenue `82e62ca6`. Their source unit costs are 4, 8, 10, 10 and 20 respectively, rendered widths 24, 24, 24, 48 and 48 metres, and car lanes per direction 1, 2, 2, 2 and 3. The UI offers a labeled select; Q/E and controller X cycle choices. Physical-controller behavior remains unverified.

Each draft command preserves its source entry through explicit Save batch replay, serialized city state and reload. Older commands without an entry retain the default low-density street. Unknown entries and authored city-boundary variants are rejected for construction. Wider road footprints are checked against water and existing lots; the road ghost displays the selected width. Terrain grading, curved-road pricing, junctions, native bridge models and upgrading existing roads remain unfinished. Selecting a higher road density does not yet reproduce original building-density growth. Straight chord length times recovered unit cost remains the current construction-price calculation.

## Expanded road tools in 0.2.13

High Density Street and Medium Density Avenue use original menu references (`d13bb4a6`), path declarations and textured appearances. `assets/roads/tool-menus.json` retains the source menu TGIs, title references and payload hashes for all five choices; this development evidence is not fetched during play. The medium avenue adds seven supported ribbons, sharing the two existing road texture atlases. No additional texture files or material batches are required. Model sweeps, native junctions, road upgrades, grading and complete density/traffic behavior remain unfinished.
