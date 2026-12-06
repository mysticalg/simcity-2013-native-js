import {roadJunctionPatches,JunctionIndex,cutJunctions,junctionSurface,ownedJunctionCut}from './road-junctions.js';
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
export function roadSurfaces(roads, catalog, height = () => 0, projection = null, network = null) {
  const batches = new Map(),
    fallback = [],
    phases = new Map(), activeKeys = new Set();
  // Rendering adaptation for native sampled polylines: share a cross-section
  // at bounded, unbranched joins instead of leaving a wedge between chords.
  // Hairpins and real junctions retain their separate patch geometry.
  const endpoints=new Map(),joinNormals=new Map(),pointKey=p=>`${p.x},${p.y}`;
  for(const road of roads)for(const end of ['a','b']){const key=pointKey(road[end]),list=endpoints.get(key)??[];list.push({road,end});endpoints.set(key,list);}
  for(const road of roads){
    if(!road.curveSample)continue;
    const dx=road.b.x-road.a.x,dy=road.b.y-road.a.y,length=Math.hypot(dx,dy);if(!length)continue;
    const tx=dx/length,ty=dy/length,ends={};
    for(const end of ['a','b']){
      const links=endpoints.get(pointKey(road[end]));if(links.length!==2)continue;
      const other=links.find(row=>row.road!==road);if(!other?.road.curveSample||(other.road.sourceEntry??STREET_ENTRY)!==(road.sourceEntry??STREET_ENTRY))continue;
      const node=road[end],far=other.road[other.end==='a'?'b':'a'],sign=end==='a'?-1:1,x=(far.x-node.x)*sign,y=(far.y-node.y)*sign,size=Math.hypot(x,y);if(!size)continue;
      const ox=x/size,oy=y/size;if(tx*ox+ty*oy<-.5)continue;
      const denominator=1+tx*ox+ty*oy;ends[end]=[(ty+oy)/denominator,-(tx+ox)/denominator];
    }
    if(ends.a||ends.b)joinNormals.set(road,{a:ends.a??[ty,-tx],b:ends.b??[ty,-tx]});
  }
  const junction=catalog?.junctionSurface;
  const patches=junction?roadJunctionPatches(roads,network,road=>{
    const profile=roadProfile(catalog,road);if(!profile)return null;
    return {width:profile.surfaceWidth,carriageHalf:Math.max(0,...profile.ribbons.filter(r=>r.texture===junction.roadTexture).map(r=>Math.abs(r.offset[0])+Math.abs(r.worldSize[0]*r.scale[0])/2))};
  }):[];
  const patchIndex=new JunctionIndex(patches);
  const roadOrder=new Map(roads.map((road,index)=>[road.id,index])),roadById=new Map(roads.map(road=>[road.id,road]));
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
    const half=profile.surfaceWidth/2,near=patchIndex.query({minX:Math.min(road.a.x,road.b.x)-half,maxX:Math.max(road.a.x,road.b.x)+half,minY:Math.min(road.a.y,road.b.y)-half,maxY:Math.max(road.a.y,road.b.y)+half});
    const ownership=near.flatMap(patch=>patch.roads.includes(road.id)?patch.roads.filter(id=>roadOrder.get(id)<roadOrder.get(road.id)).map(id=>ownedJunctionCut(roadById.get(id),roadWidth(catalog,roadById.get(id)),patch)).filter(Boolean):[]);
    const masks=[...near,...ownership];
    const normals=joinNormals.get(road);
    const cacheKey=JSON.stringify([key,road.a.x,road.a.y,road.b.x,road.b.y,start,masks.map(p=>p.key),normals]);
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
          const fraction=i/steps,crossX=normals?normals.a[0]*(1-fraction)+normals.b[0]*fraction:ty,crossY=normals?normals.a[1]*(1-fraction)+normals.b[1]*fraction:-tx;
          const x = road.a.x + tx * along + crossX * lateral,
            y = road.a.y + ty * along + crossY * lateral;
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
    if(masks.length)for(const [texture,batch]of localBatches){
      if(junction.preserveTextures.includes(texture))continue;
      const clipped=cutJunctions(batch,masks,height);if(clipped.indices.length)localBatches.set(texture,clipped);else localBatches.delete(texture);
    }
    append(projection?projection.set(cacheKey,localBatches):localBatches);
  }
  const previous=new JunctionIndex([]);
  for(const patch of patches){
    const texture=patch.roads.every(id=>junction.streetEntries?.includes((roadById.get(id).sourceEntry??STREET_ENTRY).toString(16)))?junction.streetTexture:junction.texture;
    const earlier=previous.query(patch.bounds),key='junction:'+texture+':'+patch.key+':'+earlier.map(p=>p.key).join('|');activeKeys.add(key);
    let cached=projection?.get(key);
    if(!cached){const surface=cutJunctions(junctionSurface(patch,height,junction.period),earlier,height),local=new Map(surface.indices.length?[[texture,surface]]:[]);cached=projection?projection.set(key,local):local}
    append(cached);
    if(patch.coveragePolygons)for(const polygon of patch.coveragePolygons)previous.add({polygon,bounds:{minX:Math.min(...polygon.map(p=>p[0])),maxX:Math.max(...polygon.map(p=>p[0])),minY:Math.min(...polygon.map(p=>p[1])),maxY:Math.max(...polygon.map(p=>p[1]))},key:JSON.stringify(polygon)});else previous.add(patch);
  }
  projection?.prune(activeKeys);
  return { batches, fallback };
}
