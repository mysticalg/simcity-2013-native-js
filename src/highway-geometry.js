import {Vector3,CubicBezierCurve3,CurvePath} from "three";
export const FREEWAY_ENTRY=0x017a430a;
const near=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))<.25;
export function pathChains(records,entry){
  const groups=new Map();
  for(const record of records){
    if(record.entryId!==entry)continue;
    if(!Array.isArray(record.controls)||record.controls.length!==4||record.controls.some(p=>p.length!==3||!p.every(Number.isFinite)))throw Error("Invalid original freeway curve");
    const group=groups.get(record.path)||[];group.push(record);groups.set(record.path,group);
  }
  const result=[];
  for(const group of groups.values()){
    const remaining=[...group];
    while(remaining.length){
      const first=remaining.findIndex(r=>!remaining.some(other=>other!==r&&near(other.controls[3],r.controls[0])));
      const chain=[remaining.splice(Math.max(0,first),1)[0]];
      while(remaining.length){const next=remaining.findIndex(r=>near(chain.at(-1).controls[3],r.controls[0]));if(next<0)break;chain.push(remaining.splice(next,1)[0]);}
      result.push(chain);
    }
  }
  return result;
}
export const highwayChains=records=>pathChains(records,FREEWAY_ENTRY);
const intersects=(points,extent=1600)=>![0,1].some(axis=>Math.max(...points.map(p=>p[axis])) < -extent || Math.min(...points.map(p=>p[axis])) > extent);
export const hasRegionalPath=(records,origin,entry)=>records.some(r=>r.entryId===entry&&intersects(r.controls.map(p=>[p[0]-origin[0],p[1]-origin[1]])));
export const hasRegionalHighway=(records,origin)=>hasRegionalPath(records,origin,FREEWAY_ENTRY);
function clip(poly,axis,bound,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-bound)*sign,db=(b[axis]-bound)*sign;
    if(da>=-1e-8)out.push(a);
    if((da>=-1e-8)!==(db>=-1e-8)){const t=da/(da-db),p=a.map((v,j)=>v+(b[j]-v)*t);p[axis]=bound;out.push(p);}
  }
  return out;
}
const ringStrips=[[-1536,-1024,-1536,1536],[1024,1536,-1536,1536],[-1024,1024,-1536,-1024],[-1024,1024,1024,1536]];
export function clipHighwayTriangle(triangle,{includeCity=false}={}){
  const strips=includeCity?[[-1536,1536,-1536,1536]]:ringStrips;
  const xs=triangle.map(p=>p[0]),ys=triangle.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  if(xmax < -1536 || xmin > 1536 || ymax < -1536 || ymin > 1536 || (!includeCity&&xmin > -1024 && xmax < 1024 && ymin > -1024 && ymax < 1024))return [];
  const [a,b,c]=triangle,u=b.slice(0,3).map((v,j)=>v-a[j]),v=c.slice(0,3).map((v,j)=>v-a[j]);
  if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<=1e-8)return [];
  // Most eight-metre faces are wholly inside one display strip. Preserve
  // their original vertices/UVs and avoid polygon clipping allocations.
  if(strips.some(([x0,x1,y0,y1])=>xmin>=x0&&xmax<=x1&&ymin>=y0&&ymax<=y1))return [triangle];
  const result=[];
  for(const [stripIndex,[xmin,xmax,ymin,ymax]] of strips.entries()){
    if(xs.every(x=>x<xmin)||xs.every(x=>x>xmax)||ys.every(y=>y<ymin)||ys.every(y=>y>ymax))continue;
    let poly=triangle;
    for(const [axis,bound,sign] of [[0,xmin,1],[0,xmax,-1],[1,ymin,1],[1,ymax,-1]]){poly=clip(poly,axis,bound,sign);if(poly.length<3)break;}
    for(let i=1;i+1<poly.length;i++){
      const [a,b,c]=[poly[0],poly[i],poly[i+1]],u=b.slice(0,3).map((v,j)=>v-a[j]),v=c.slice(0,3).map((v,j)=>v-a[j]);
      const cx=(a[0]+b[0]+c[0])/3,cy=(a[1]+b[1]+c[1])/3;
      const owner=strips.findIndex(([x0,x1,y0,y1])=>cx>=x0-1e-8&&cx<=x1+1e-8&&cy>=y0-1e-8&&cy<=y1+1e-8);
      if(owner===stripIndex&&Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8)result.push([a,b,c]);
    }
  }
  return result;
}
// Component-local affine transforms compose child first, then its ancestors.
// Preserve nonuniform parent scales: flattening scales before rotation changes
// the original track edge heights. UV period remains worldSize.y.
export function ribbonEdges(ribbon){
  const period=Math.abs(ribbon.worldSize[1]);
  if(!Number.isFinite(period)||!period||!Number.isFinite(ribbon.worldSize[0]))throw Error("Invalid original ribbon dimensions");
  if(!ribbon.transforms){
    const width=ribbon.worldSize[0]*ribbon.scale[0],pitch=ribbon.rotation[1]*Math.PI/180,yaw=ribbon.rotation[2]*Math.PI/180;
    if(ribbon.rotation[0]||ribbon.offset[1])throw Error("Unsupported ordinary freeway ribbon transform");
    const across=width*Math.cos(pitch)*Math.cos(yaw),along=width*Math.cos(pitch)*Math.sin(yaw),up=-width*Math.sin(pitch);
    return {period,reflected:width<0,edges:[-.5,.5].map(edge=>[ribbon.offset[0]+edge*across,edge*along,ribbon.offset[2]+edge*up])};
  }
  if(!Array.isArray(ribbon.transforms)||!ribbon.transforms.length||ribbon.transforms.length>8)throw Error("Invalid original compound ribbon transform");
  let determinant=1;
  for(const t of ribbon.transforms){
    if(['offset','scale','rotation'].some(k=>!Array.isArray(t[k])||t[k].length!==3||!t[k].every(Number.isFinite))||t.scale.some(v=>v===0))throw Error("Invalid original compound ribbon transform");
    determinant*=t.scale.reduce((a,b)=>a*b,1);
  }
  const edges=[-.5,.5].map(side=>{
    let [x,y,z]=[ribbon.worldSize[0]*side,0,0];
    for(const t of [...ribbon.transforms].reverse()){
      x*=t.scale[0];y*=t.scale[1];z*=t.scale[2];
      const [rx,ry,rz]=t.rotation.map(v=>v*Math.PI/180);
      [y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];
      [x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];
      [x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];
      x+=t.offset[0];y+=t.offset[1];z+=t.offset[2];
    }
    return [x,y,z];
  });
  return {period,reflected:determinant*ribbon.worldSize[0]<0,edges};
}
// Source widths, offsets, rotations, mesh vertices and authored 3D splines.
// Eight-metre tessellation, clip band and lighting normals are browser adaptations.
export function regionalPathGeometry(records,origin,seaZ,definition,{includeCity=false}={}){
  if(definition?.format!==1||!Number.isInteger(definition.entry)||definition.entry<=0||!Number.isFinite(seaZ))throw Error("Missing original freeway definition");
  const batches=new Map();
  const add=(texture,tag,triangle)=>{
    const clipped=clipHighwayTriangle(triangle,{includeCity});if(!clipped.length)return;
    let batch=batches.get(texture);if(!batch)batches.set(texture,batch={positions:[],uv:[],indices:[],vertices:new Map()});
    for(const tri of clipped)for(const p of tri){
      const key=tag+':'+p.map(v=>v.toFixed(7)).join(':');let index=batch.vertices.get(key);
      if(index===undefined){index=batch.positions.length/3;batch.positions.push(...p.slice(0,3));batch.uv.push(...p.slice(3));batch.vertices.set(key,index);}
      batch.indices.push(index);
    }
  };
  for(const chain of pathChains(records,definition.entry)){
    if(!chain.some(r=>intersects(r.controls.map(p=>[p[0]-origin[0],p[1]-origin[1]]))))continue;
    const path=new CurvePath();
    for(const r of chain)path.add(new CubicBezierCurve3(...r.controls.map(p=>new Vector3(p[0]-origin[0],p[1]-origin[1],p[2]-seaZ))));
    const length=path.getLength();if(length<.001)continue;if(length>100000)throw Error("Original freeway exceeds bounded path length");
    const frames=new Map();
    const frame=d=>{d=Math.max(0,Math.min(length,d));const key=d.toFixed(7);if(frames.has(key))return frames.get(key);
      const t=d/length,p=path.getPointAt(t),v=path.getTangentAt(t),norm=Math.hypot(v.x,v.y)||1,f={p,nx:v.y/norm,ny:-v.x/norm};frames.set(key,f);return f;};
    const outside=(a,b)=>!intersects([[a.p.x,a.p.y],[b.p.x,b.p.y]])||(!includeCity&&[a,b].every(f=>Math.abs(f.p.x)<960&&Math.abs(f.p.y)<960));
    for(const ribbon of definition.ribbons){
      const {period,reflected,edges}=ribbonEdges(ribbon);
      const at=(d,side)=>{const f=frame(d),[lateral,forward,z]=edges[side];
        return [f.p.x+f.nx*lateral-f.ny*forward,f.p.y+f.ny*lateral+f.nx*forward,f.p.z+z+.12,
          side?ribbon.uvEnd[0]:ribbon.uvStart[0],ribbon.uvStart[1]-d/period];};
      for(let d=0;d<length;d+=8){const end=Math.min(length,d+8);if(outside(frame(d),frame(end)))continue;
        const p=[at(d,0),at(d,1),at(end,0),at(end,1)],triangles=reflected?[[0,2,1],[2,3,1]]:[[0,1,2],[2,1,3]];
        for(const tri of triangles)add(ribbon.texture,'r'+ribbon.row,tri.map(i=>p[i]));
      }
    }
    for(const sweep of definition.sweeps){
      const model=definition.models[sweep.model];if(sweep.rotation.some(Boolean)||sweep.offset[1]||!sweep.distort||!sweep.repeatUV)throw Error("Unsupported ordinary freeway sweep transform");
      const vertices=[];
      for(let i=0;i<model.position.length;i+=3)vertices.push(model.position.slice(i,i+3).map((v,j)=>v*sweep.scale[j]));
      const minY=Math.min(...vertices.map(v=>v[1])),maxY=Math.max(...vertices.map(v=>v[1])),tileLength=maxY-minY;
      if(tileLength<=0)throw Error("Invalid original freeway sweep length");
      for(let d=0;d<length;d+=8){const end=Math.min(length,d+8);if(outside(frame(d),frame(end)))continue;
        const points=vertices.map((v,i)=>{const distance=d+(v[1]-minY)/tileLength*(end-d),f=frame(distance),x=v[0]+sweep.offset[0];
          return [f.p.x+f.nx*x,f.p.y+f.ny*x,f.p.z+v[2]+sweep.offset[2],model.uv[i*2],distance/tileLength];});
        for(let i=0;i<model.indices.length;i+=3){const tri=model.indices.slice(i,i+3);if(sweep.scale.reduce((a,b)=>a*b,1)<0)[tri[1],tri[2]]=[tri[2],tri[1]];
          add(sweep.texture,'s'+sweep.row+':'+i,tri.map(i=>points[i]));}
      }
    }
  }
  for(const batch of batches.values())delete batch.vertices;
  return batches;
}

export function highwayGeometry(records,origin,seaZ,definition){
  if(definition?.entry!==FREEWAY_ENTRY)throw Error("Missing original freeway definition");
  return regionalPathGeometry(records,origin,seaZ,definition);
}
