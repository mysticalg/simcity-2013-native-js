// Original ribbon dimensions and UV intervals come from assets/roads/catalog.json.
export const STREET_ENTRY = 0x13e5fc33;
export const BUILDABLE_ROADS = [
  { entry: STREET_ENTRY, name: "Low Density Street" },
  { entry: 0x22a85851, name: "Medium Density Street" },
  { entry: 0xf8900236, name: "High Density Street" },
  { entry: 0xe5ce83a6, name: "Medium Density Avenue" },
  { entry: 0x82e62ca6, name: "High Density Avenue" },
  { entry: 0x6fb8287e, name: "High Density Streetcar Avenue" },
];
export const roadProfile = (catalog, road) =>
  catalog?.paths[
    (road.sourceEntry ?? STREET_ENTRY).toString(16).padStart(8, "0")
  ];
export const roadWidth = (catalog, road) =>
  roadProfile(catalog, road)?.surfaceWidth || 8;

// Batches share the original diffuse atlases. Terrain draping and chord arc lengths
// are provisional; native junctions, grading, model sweeps and bridges are not here.
export function roadSurfaces(roads, catalog, height = () => 0, projection = null) {
  const batches = new Map(),
    fallback = [],
    phases = new Map(), activeKeys = new Set();
  const append = local => {
    for(const [texture,source] of local){
      let target=batches.get(texture);
      if(!target)batches.set(texture,target={positions:[],uv:[],indices:[]});
      const offset=target.positions.length/3;
      for(const value of source.positions)target.positions.push(value);
      for(const value of source.uv)target.uv.push(value);
      for(const index of source.indices)target.indices.push(index+offset);
    }
  };
  for (const road of roads) {
    const profile = roadProfile(catalog, road);
    if (!profile?.ribbons.length) {
      fallback.push(road);
      continue;
    }
    const dx = road.b.x - road.a.x,
      dy = road.b.y - road.a.y,
      length = Math.hypot(dx, dy);
    if (!length) continue;
    const tx = dx / length,
      ty = dy / length,
      key = road.sourceEntry ?? STREET_ENTRY;
    const previous = phases.get(key);
    const start =
      previous &&
      Math.hypot(previous.b.x - road.a.x, previous.b.y - road.a.y) < 0.01
        ? previous.distance
        : 0;
    phases.set(key, { b: road.b, distance: start + length });
    const cacheKey=JSON.stringify([key,road.a.x,road.a.y,road.b.x,road.b.y,start]);
    activeKeys.add(cacheKey);
    const cached=projection?.get(cacheKey);
    if(cached){append(cached);continue;}
    const localBatches=new Map();
    for (const ribbon of profile.ribbons) {
      let batch = localBatches.get(ribbon.texture);
      if (!batch)
        localBatches.set(
          ribbon.texture,
          (batch = { positions: [], uv: [], indices: [] }),
        );
      const width = ribbon.worldSize[0] * ribbon.scale[0],
        period = Math.abs(ribbon.worldSize[1]),
        bank = (ribbon.rotation?.[1] ?? 0) * Math.PI / 180;
      const steps = Math.max(1, Math.ceil(length / 8)),
        across = Math.max(1, Math.ceil(Math.abs(width) / 8));
      const base = batch.positions.length / 3;
      for (let i = 0; i <= steps; i++)
        for (let j = 0; j <= across; j++) {
          const along = (length * i) / steps + ribbon.offset[1],
            crossSection = width * (j / across - 0.5),
            lateral = ribbon.offset[0] + Math.cos(bank) * crossSection;
          const x = road.a.x + tx * along + ty * lateral,
            y = road.a.y + ty * along - tx * lateral;
          batch.positions.push(x, y, height(x, y) + ribbon.offset[2] - Math.sin(bank) * crossSection + 0.16);
          batch.uv.push(
            ribbon.uvStart[0] +
              ((ribbon.uvEnd[0] - ribbon.uvStart[0]) * j) / across,
            ribbon.uvStart[1] - (start + (length * i) / steps) / period,
          );
        }
      for (let i = 0; i < steps; i++)
        for (let j = 0; j < across; j++) {
          const a = base + i * (across + 1) + j,
            b = a + across + 1;
          batch.indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
    append(projection?projection.set(cacheKey,localBatches):localBatches);
  }
  projection?.prune(activeKeys);
  return { batches, fallback };
}
