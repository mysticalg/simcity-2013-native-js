import { STREET_ENTRY } from "./road-surfaces.js";
import { nativeZoningSegmentIntersection } from "./zoning-intersection.js";
export const CAR_HANDLER = 0x54abdf8c;
export function laneTable(rules, road, handler = CAR_HANDLER) {
  return rules?.paths[
    (road.sourceEntry ?? STREET_ENTRY).toString(16).padStart(8, "0")
  ]?.rows.find((row) => row.handler === handler);
}
const dot = (a, b) => a.x * b.x + a.y * b.y;
export function transportAllowsPath(rules, road, transport) {
  if (!transport?.pathFilterKnown)
    throw Error("Missing original transport path-filter declaration");
  const path =
    rules?.paths[
      (road.sourceEntry ?? STREET_ENTRY).toString(16).padStart(8, "0")
    ];
  if (!path) return false;
  return (
    transport.pathFilter === null || path.filters.includes(transport.pathFilter)
  );
}
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
// Native lane availability and planar segment intersection; graph construction,
// endpoint assistance, junction surfaces and shortest-distance routing are provisional.
// This derived graph is rebuilt only after geometry changes and is never networked.
export function buildRoadNetwork(
  roads,
  rules,
  handler = CAR_HANDLER,
  transport,
) {
  if (transport && (!rules || !transport.pathFilterKnown))
    throw Error("Missing original transport path-filter declaration");
  handler = transport?.handler ?? handler;
  const eligible = roads.filter((r) =>
    rules
      ? (laneTable(rules, r, handler)?.lanesPerDirection || 0) > 0 &&
        (!transport || transportAllowsPath(rules, r, transport))
      : true,
  );
  const cuts = eligible.map(() => [0, 1]),
    grid = new Map(),
    pairs = new Set();
  const add = (i, t) => {
    if (t >= -1e-7 && t <= 1 + 1e-7) cuts[i].push(Math.max(0, Math.min(1, t)));
  };
  const meet = (i, j) => {
    const a = eligible[i],
      b = eligible[j],
      u = sub(a.b, a.a),
      v = sub(b.b, b.a),
      hit = nativeZoningSegmentIntersection([a.a,a.b,b.a,b.b].map(p=>[p.x,p.y]));
    // Original routine returns one crossing or the two ends of a collinear
    // overlap. Project its float points onto the stored road segments; source
    // float rounding can put an accepted endpoint just beyond the double input.
    for(const point of [hit.first,hit.second]){
      if(!point)continue;
      for(const [index,road,d] of [[i,a,u],[j,b,v]]){
        const l2=dot(d,d);
        if(l2)add(index,Math.max(0,Math.min(1,((point[0]-road.a.x)*d.x+(point[1]-road.a.y)*d.y)/l2)));
      }
    }
    // Endpoint attachment also handles parallel/overlapping segments and saved float controls.
    for (const [n, m] of [
      [i, j],
      [j, i],
    ]) {
      const r = eligible[n],
        s = eligible[m],
        d = sub(s.b, s.a),
        l2 = dot(d, d);
      for (const [p, t] of [
        [r.a, 0],
        [r.b, 1],
      ]) {
        const f = Math.max(0, Math.min(1, dot(sub(p, s.a), d) / l2));
        if (Math.hypot(p.x - s.a.x - f * d.x, p.y - s.a.y - f * d.y) < 1) {
          add(n, t);
          add(m, f);
        }
      }
    }
  };
  eligible.forEach((r, i) => {
    for (
      let x = Math.floor((Math.min(r.a.x, r.b.x) - 1) / 128);
      x <= Math.floor((Math.max(r.a.x, r.b.x) + 1) / 128);
      x++
    )
      for (
        let y = Math.floor((Math.min(r.a.y, r.b.y) - 1) / 128);
        y <= Math.floor((Math.max(r.a.y, r.b.y) + 1) / 128);
        y++
      ) {
        const key = `${x}:${y}`,
          bucket = grid.get(key) || [];
        for (const j of bucket) {
          const pair = `${j}:${i}`;
          if (!pairs.has(pair)) {
            pairs.add(pair);
            meet(j, i);
          }
        }
        bucket.push(i);
        grid.set(key, bucket);
      }
  });
  const nodes = [],
    nodeGrid = new Map(),
    edges = [],
    roots = new Set();
  const node = (p) => {
    const x = Math.floor(p.x),
      y = Math.floor(p.y);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const id of nodeGrid.get(`${x + dx}:${y + dy}`) || [])
          if (Math.hypot(p.x - nodes[id].x, p.y - nodes[id].y) < 1) return id;
    const id = nodes.length;
    nodes.push({ ...p, edges: [] });
    const key = `${x}:${y}`,
      bucket = nodeGrid.get(key) || [];
    bucket.push(id);
    nodeGrid.set(key, bucket);
    return id;
  };
  eligible.forEach((r, i) => {
    const values = [...new Set(cuts[i])].sort((a, b) => a - b),
      u = sub(r.b, r.a),
      length = Math.hypot(u.x, u.y);
    for (let j = 1; j < values.length; j++) {
      const t0 = values[j - 1],
        t1 = values[j];
      if ((t1 - t0) * length < 1e-6) continue;
      const from = node({ x: r.a.x + u.x * t0, y: r.a.y + u.y * t0 }),
        to = node({ x: r.a.x + u.x * t1, y: r.a.y + u.y * t1 });
      if (from === to) continue;
      const id = edges.length;
      edges.push({
        road: r.id,
        from,
        to,
        length: (t1 - t0) * length,
        t0,
        t1,
        lane: laneTable(rules, r, handler),
      });
      nodes[from].edges.push(id);
      nodes[to].edges.push(id);
      if (r.gateway) {
        roots.add(from);
        roots.add(to);
      }
    }
  });
  const reachableRoads = new Set(),
    seen = new Set(roots),
    queue = [...roots];
  for (let i = 0; i < queue.length; i++)
    for (const id of nodes[queue[i]].edges) {
      const edge = edges[id],
        other = edge.from === queue[i] ? edge.to : edge.from;
      reachableRoads.add(edge.road);
      if (!seen.has(other)) {
        seen.add(other);
        queue.push(other);
      }
    }
  return { nodes, edges, reachableRoads, handler };
}

export function shortestRoadRoute(network, start, end) {
  if (!network.nodes[start] || !network.nodes[end]) return null;
  const distances = new Map([[start, 0]]),
    previous = new Map(),
    pending = new Set([start]);
  while (pending.size) {
    let current;
    for (const id of pending)
      if (current === undefined || distances.get(id) < distances.get(current))
        current = id;
    pending.delete(current);
    if (current === end) break;
    for (const id of network.nodes[current].edges) {
      const edge = network.edges[id],
        next = edge.from === current ? edge.to : edge.from,
        d = distances.get(current) + edge.length;
      if (d < (distances.get(next) ?? Infinity)) {
        distances.set(next, d);
        previous.set(next, { node: current, edge: id });
        pending.add(next);
      }
    }
  }
  if (!distances.has(end)) return null;
  const edges = [];
  for (let at = end; at !== start;) {
    const p = previous.get(at);
    edges.push(p.edge);
    at = p.node;
  }
  return { distance: distances.get(end), edges: edges.reverse() };
}
