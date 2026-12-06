// Derived browser junction geometry. Uses the same planar graph as road access;
// this is not recovered native corner, turn, signal or bridge geometry.
const EPS=1e-8;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const bounds=points=>({minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1]))});
const overlaps=(a,b)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minY<=b.maxY&&a.maxY>=b.minY;
function hull(points){
 const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),lower=[],upper=[];
 for(const p of sorted){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=EPS)lower.pop();lower.push(p)}
 for(const p of [...sorted].reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=EPS)upper.pop();upper.push(p)}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
export function roadJunctionPatches(roads,network,profileFor){
 if(!network)return [];
 const byId=new Map(roads.map(r=>[r.id,r])),patches=[];
 for(const [nodeId,node]of network.nodes.entries()){
  const arms=[];
  for(const id of node.edges){
   const edge=network.edges[id],road=byId.get(edge.road),other=network.nodes[edge.from===nodeId?edge.to:edge.from];
   if(!road||!other)continue;const profile=profileFor(road),dx=other.x-node.x,dy=other.y-node.y,length=Math.hypot(dx,dy);
   if(!profile||!length||!profile.width||!profile.carriageHalf)continue;
   const arm={x:dx/length,y:dy/length,length,edgeId:id,...profile},same=arms.find(a=>a.x*arm.x+a.y*arm.y>1-1e-7);
   if(same){same.width=Math.max(same.width,arm.width);same.carriageHalf=Math.max(same.carriageHalf,arm.carriageHalf);same.length=Math.max(same.length,length)}else arms.push(arm);
  }
  if(arms.length<2)continue;
  if(arms.length===2&&node.edges.length===2&&arms[0].x*arms[1].x+arms[0].y*arms[1].y<=.5){const pieces=node.edges.map(id=>byId.get(network.edges[id].road));if(pieces.every(r=>r?.curveSample)&&(pieces[0].sourceEntry??0x13e5fc33)===(pieces[1].sourceEntry??0x13e5fc33))continue;}
  if(arms.length===2&&arms[0].x*arms[1].x+arms[0].y*arms[1].y<-.92&&Math.abs(arms[0].width-arms[1].width)<.01)continue;
  const points=[[node.x,node.y]],fullPoints=[[node.x,node.y]],coveragePolygons=[],corePoints=[];
  for(const arm of arms){
   let distance=arm.width/2+2;
   for(const other of arms){const sine=Math.abs(arm.x*other.y-arm.y*other.x);if(sine<.05)continue;
    distance=Math.max(distance,(other.width/2+arm.carriageHalf*Math.abs(arm.x*other.x+arm.y*other.y))/sine+2);
   }
   // A source curve consists of short graph edges. Follow compatible degree-two
   // continuations so a junction opening is not truncated at the first chord.
   let current=nodeId,edgeId=arm.edgeId,remaining=distance;
   const visited=new Set(),stations=[{x:node.x,y:node.y,dx:arm.x,dy:arm.y}];
   while(!visited.has(edgeId)){
    visited.add(edgeId);const edge=network.edges[edgeId],nextId=edge.from===current?edge.to:edge.from,from=network.nodes[current],to=network.nodes[nextId];
    const length=Math.hypot(to.x-from.x,to.y-from.y),dx=(to.x-from.x)/length,dy=(to.y-from.y)/length,travel=Math.min(remaining,length);
    stations.push({x:from.x+dx*travel,y:from.y+dy*travel,dx,dy});remaining-=travel;
    if(remaining<EPS||to.edges.length!==2)break;
    const nextEdge=to.edges.find(id=>id!==edgeId),nextRoad=byId.get(network.edges[nextEdge].road),profile=nextRoad&&profileFor(nextRoad);
    if(!profile||Math.abs(profile.width-arm.width)>.01||Math.abs(profile.carriageHalf-arm.carriageHalf)>.01)break;
    const next=network.edges[nextEdge],end=network.nodes[next.from===nextId?next.to:next.from],nextLength=Math.hypot(end.x-to.x,end.y-to.y);
    if(!nextLength||dx*(end.x-to.x)/nextLength+dy*(end.y-to.y)/nextLength<.92)break;
    current=nextId;edgeId=nextEdge;
   }
   for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],w=arm.carriageHalf,polygon=hull([[a.x-a.dy*w,a.y+a.dx*w],[a.x+a.dy*w,a.y-a.dx*w],[b.x-b.dy*w,b.y+b.dx*w],[b.x+b.dy*w,b.y-b.dx*w]]);
    if(polygon.length>=3)coveragePolygons.push(polygon);
   }
   for(const side of [-1,1])corePoints.push([node.x-arm.y*arm.carriageHalf*side,node.y+arm.x*arm.carriageHalf*side]);
   for(const station of stations)for(const side of [-1,1]){
    points.push([station.x-station.dy*arm.carriageHalf*side,station.y+station.dx*arm.carriageHalf*side]);
    fullPoints.push([station.x-station.dy*arm.width/2*side,station.y+station.dx*arm.width/2*side]);
   }
  }
  const polygon=hull(points);if(polygon.length<3)continue;
  const core=hull(corePoints);if(core.length>=3)coveragePolygons.unshift(core);
  patches.push({polygon,coveragePolygons,fullPolygon:hull(fullPoints),roads:[...new Set(node.edges.map(id=>network.edges[id].road))],bounds:bounds(polygon),key:JSON.stringify([polygon,coveragePolygons])});
 }
 return patches;
}
export class JunctionIndex{
 constructor(patches){this.grid=new Map();for(const patch of patches)this.add(patch)}
 add(patch){for(let x=Math.floor(patch.bounds.minX/128);x<=Math.floor(patch.bounds.maxX/128);x++)for(let y=Math.floor(patch.bounds.minY/128);y<=Math.floor(patch.bounds.maxY/128);y++){
  const key=x+':'+y,bucket=this.grid.get(key)??[];bucket.push(patch);this.grid.set(key,bucket);
 }}
 query(box){const result=new Set();for(let x=Math.floor(box.minX/128);x<=Math.floor(box.maxX/128);x++)for(let y=Math.floor(box.minY/128);y<=Math.floor(box.maxY/128);y++)for(const patch of this.grid.get(x+':'+y)??[])if(overlaps(box,patch.bounds))result.add(patch);return [...result]}
}
function halfPlane(poly,a,b,sign){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],dp=cross(a,b,p)*sign,dq=cross(a,b,q)*sign;
  if(dp>=-EPS)out.push(p);
  if((dp>=-EPS)!==(dq>=-EPS)){const t=dp/(dp-dq);out.push(p.map((v,j)=>v+(q[j]-v)*t))}
 }return out;
}
export function ownedJunctionCut(road,width,patch){
 const dx=road.b.x-road.a.x,dy=road.b.y-road.a.y,length=Math.hypot(dx,dy);if(!length)return null;
 const x=-dy/length*width/2,y=dx/length*width/2;
 let polygon=hull([[road.a.x+x,road.a.y+y],[road.a.x-x,road.a.y-y],[road.b.x+x,road.b.y+y],[road.b.x-x,road.b.y-y]]);
 for(let i=0;i<patch.fullPolygon.length&&polygon.length>=3;i++)polygon=halfPlane(polygon,patch.fullPolygon[i],patch.fullPolygon[(i+1)%patch.fullPolygon.length],1);
 polygon=hull(polygon);
 return polygon.length>=3?{polygon,bounds:bounds(polygon),key:JSON.stringify(polygon)}:null;
}
function subtract(poly,patch){
 const out=[];let remainder=poly;
 for(let i=0;i<patch.polygon.length&&remainder.length>=3;i++){
  const a=patch.polygon[i],b=patch.polygon[(i+1)%patch.polygon.length];
  if(Math.hypot(a[0]-b[0],a[1]-b[1])<EPS)continue;
  const outside=halfPlane(remainder,a,b,-1);
  if(outside.length>=3)out.push(outside);remainder=halfPlane(remainder,a,b,1);
 }return out;
}
// Clip original ribbon triangles out of the carriageway opening, preserving UVs
// and authored height offsets before projection onto the rendered terrain.
export function cutJunctions(batch,patches,height){
 if(!patches.length)return batch;
 const out={positions:[...batch.positions],uv:[...batch.uv],indices:[]},vertices=new Map(),fresh=new Map();
 const vertex=i=>{if(!vertices.has(i)){const [x,y,z]=batch.positions.slice(i*3,i*3+3);vertices.set(i,[x,y,z-height(x,y),...batch.uv.slice(i*2,i*2+2)])}return vertices.get(i)};
 const add=(p,winding)=>{const key=winding+':'+p.map(v=>v.toFixed(8)).join(':');if(!fresh.has(key)){fresh.set(key,out.positions.length/3);out.positions.push(p[0],p[1],height(p[0],p[1])+p[2]);out.uv.push(p[3],p[4])}return fresh.get(key)};
 for(let at=0;at<batch.indices.length;at+=3){
  const ids=batch.indices.slice(at,at+3),xy=ids.map(i=>batch.positions.slice(i*3,i*3+2)),box=bounds(xy),near=patches.filter(p=>overlaps(box,p.bounds));
  if(!near.length){out.indices.push(...ids);continue}
  let pieces=[ids.map(vertex)];for(const patch of near)pieces=pieces.flatMap(poly=>subtract(poly,patch));
  const winding=Math.sign(cross(...xy));
  for(const poly of pieces)for(let i=1;i+1<poly.length;i++)if(Math.abs(cross(poly[0],poly[i],poly[i+1]))>EPS)out.indices.push(add(poly[0],winding),add(poly[i],winding),add(poly[i+1],winding));
 }
 return out;
}
export function junctionSurface(patch,height,period){
 // A convex envelope is useful for cutting lane ribbons, but must not fill
 // empty wedges between nearly parallel branches or curved continuations.
 // Build the union of the actual carriageway strips, with one face owner.
 if(patch.coveragePolygons){
  const out={positions:[],uv:[],indices:[]},earlier=[];
  for(const polygon of patch.coveragePolygons){
   const batch=cutJunctions(junctionSurface({polygon},height,period),earlier,height),offset=out.positions.length/3;
   out.positions.push(...batch.positions);out.uv.push(...batch.uv);out.indices.push(...batch.indices.map(i=>i+offset));earlier.push({polygon,bounds:bounds(polygon)});
  }
  return out;
 }
 const out={positions:[],uv:[],indices:[]},centre=patch.polygon.reduce((a,p)=>[a[0]+p[0]/patch.polygon.length,a[1]+p[1]/patch.polygon.length],[0,0]);
 const vertices=new Map(),add=p=>{const key=p.map(v=>v.toFixed(8)).join(':');if(!vertices.has(key)){vertices.set(key,out.positions.length/3);out.positions.push(p[0],p[1],height(p[0],p[1])+.16);out.uv.push(p[0]/period[0],p[1]/period[1])}return vertices.get(key)};
 const pending=patch.polygon.map((p,i)=>[centre,p,patch.polygon[(i+1)%patch.polygon.length]]);
 while(pending.length){
  const triangle=pending.pop(),lengths=triangle.map((p,i)=>Math.hypot(p[0]-triangle[(i+1)%3][0],p[1]-triangle[(i+1)%3][1])),edge=lengths.indexOf(Math.max(...lengths));
  if(lengths[edge]<=16){if(Math.abs(cross(...triangle))>EPS)out.indices.push(...triangle.map(add));continue}
  const a=triangle[edge],b=triangle[(edge+1)%3],c=triangle[(edge+2)%3],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];pending.push([a,mid,c],[mid,b,c]);
 }
 return out;
}
