/** Original F0 heightfield. World Z is raw/32-1024; display Z is relative to sea. */
export class HeightField {
  constructor(
    buffer,
    descriptor,
    { heightScale = 1 / 32, heightBias = -1024, seaZ = -870 } = {},
  ) {
    this.size = descriptor.size;
    this.spacing = descriptor.spacing;
    this.origin = descriptor.origin;
    if (buffer.byteLength !== this.size * this.size * 2)
      throw Error("Invalid original heightfield length");
    const view = new DataView(buffer);
    this.values = Float32Array.from(
      { length: this.size ** 2 },
      (_, i) => view.getUint16(i * 2, true) * heightScale + heightBias - seaZ,
    );
    this.min = this.values.reduce((a, b) => Math.min(a, b), Infinity);
    this.max = this.values.reduce((a, b) => Math.max(a, b), -Infinity);
  }
  height(x, y) {
    const n = this.size - 1,
      px = Math.max(0, Math.min(n, (x - this.origin[0]) / this.spacing)),
      py = Math.max(0, Math.min(n, (y - this.origin[1]) / this.spacing));
    const ix = Math.floor(px),
      iy = Math.floor(py),
      fx = px - ix,
      fy = py - iy;
    const a = this.values[iy * this.size + ix],
      b = this.values[iy * this.size + Math.min(ix + 1, n)],
      c = this.values[Math.min(iy + 1, n) * this.size + ix],
      d = this.values[Math.min(iy + 1, n) * this.size + Math.min(ix + 1, n)];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
  dryFootprint(x, y, w = 0, h = 0) {
    return [
      [x, y],
      [x - w / 2, y - h / 2],
      [x + w / 2, y - h / 2],
      [x - w / 2, y + h / 2],
      [x + w / 2, y + h / 2],
    ].every(([px, py]) => this.height(px, py) > 0);
  }
  intersectRay(origin, direction) {
    let enter = 0,
      exit = Infinity;
    const bounds = [
      [-1024, 1024],
      [-1024, 1024],
      [this.min - 0.01, this.max + 0.01],
    ];
    for (const [i, key] of ["x", "y", "z"].entries()) {
      if (Math.abs(direction[key]) < 1e-10) {
        if (origin[key] < bounds[i][0] || origin[key] > bounds[i][1])
          return null;
        continue;
      }
      const a = (bounds[i][0] - origin[key]) / direction[key],
        b = (bounds[i][1] - origin[key]) / direction[key];
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
    if (exit < enter || !Number.isFinite(exit)) return null;
    const at = (t) => ({
      x: origin.x + direction.x * t,
      y: origin.y + direction.y * t,
      z: origin.z + direction.z * t,
    });
    const delta = (t) => {
      const p = at(t);
      return p.z - this.height(p.x, p.y);
    };
    let previous = enter,
      above = delta(enter);
    for (let t = Math.min(exit, enter + 4); t <= exit;) {
      const below = delta(t);
      if (above >= 0 && below <= 0) {
        let lo = previous,
          hi = t;
        for (let i = 0; i < 14; i++) {
          const mid = (lo + hi) / 2;
          if (delta(mid) > 0) lo = mid;
          else hi = mid;
        }
        return at((lo + hi) / 2);
      }
      if (t === exit) break;
      previous = t;
      above = below;
      t = Math.min(exit, t + 4);
    }
    return null;
  }
}

export function bootstrapRoads(curves) {
  return bootstrapRoadData(curves).roads;
}
export const BOOTSTRAP_AVENUE_ENTRIES=Object.freeze([0x82e62ca6,0x173e62c1,0x6f3f4505,0x61dc7636]);
// Keep the existing sampled city-road layout byte-for-byte compatible, while
// retaining its exact correspondence to the authored three-dimensional curves.
export function bootstrapRoadData(curves) {
  const roads = [];
  const sources=[];
  // Original visible city avenues and their authored entrance sections.
  const entries = new Set(BOOTSTRAP_AVENUE_ENTRIES);
  for (const [curveIndex,curve] of curves.entries()) {
    if (!entries.has(curve.entryId)) continue;
    const p = curve.controls;
    const at = (t) => {
      const u = 1 - t;
      return {
        x:
          u ** 3 * p[0][0] +
          3 * u * u * t * p[1][0] +
          3 * u * t * t * p[2][0] +
          t ** 3 * p[3][0],
        y:
          u ** 3 * p[0][1] +
          3 * u * u * t * p[1][1] +
          3 * u * t * t * p[2][1] +
          t ** 3 * p[3][1],
      };
    };
    const length = p
        .slice(1)
        .reduce(
          (sum, q, i) => sum + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]),
          0,
        ),
      steps = Math.max(1, Math.ceil(length / 8));
    for (let i = 0; i < steps; i++) {
      const a = at(i / steps),
        b = at((i + 1) / steps);
      if ([a, b].every((q) => Math.abs(q.x) <= 1024 && Math.abs(q.y) <= 1024)){
        sources.push({curveIndex,range:[i/steps,(i+1)/steps]});
        roads.push({
          id: roads.length,
          a,
          b,
          gateway: true,
          sourceEntry: curve.entryId,
        });
      }
    }
  }
  return {roads,sources};
}

const authoredRoadKey=road=>JSON.stringify([road.sourceEntry,road.a.x,road.a.y,road.b.x,road.b.y]);
// Local asset-derived index; no per-segment control arrays enter city saves.
// Only exact saved geometry matches are accepted. Proximity is not provenance.
export function indexAuthoredRoadCurves(curves){
  const {roads,sources}=bootstrapRoadData(curves),index=new Map();
  const controls=new Map();
  for(let i=0;i<roads.length;i++){
    const source=sources[i],curve=curves[source.curveIndex];
    if(!Array.isArray(curve.controls)||curve.controls.length!==4||curve.controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))throw Error('Invalid authored road cubic');
    if(!controls.has(source.curveIndex))controls.set(source.curveIndex,Object.freeze(curve.controls.map(p=>Object.freeze([...p]))));
    const key=authoredRoadKey(roads[i]),record=Object.freeze({curveIndex:source.curveIndex,range:Object.freeze([...source.range]),controls:controls.get(source.curveIndex)});
    index.set(key,index.has(key)?null:record);
  }
  return index;
}
export function resolveAuthoredRoadCurve(index,road){
  if(!(index instanceof Map))throw Error('Missing authored road index');
  if(!road?.gateway||!road.a||!road.b||![road.a.x,road.a.y,road.b.x,road.b.y].every(Number.isFinite))return null;
  return index.get(authoredRoadKey(road))??null;
}
