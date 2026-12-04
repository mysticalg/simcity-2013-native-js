// Rendering adaptation: conform to the exact triangles drawn by CityView's
// terrain mesh. This does not flatten land or implement native road grading.
const EPS=1e-8;
const distance=(v,axis,bound,sign)=>((axis===2?v[0]+v[1]:v[axis])-bound)*sign;
function clip(poly,axis,bound,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a,axis,bound,sign),db=distance(b,axis,bound,sign);
    if(da>=-EPS)out.push(a);
    if((da>=-EPS)!==(db>=-EPS)){
      const t=Math.max(0,Math.min(1,da/(da-db))),p=a.map((value,j)=>value+(b[j]-value)*t);
      if(axis===2)p[1]=bound-p[0];else p[axis]=bound;
      out.push(p);
    }
  }
  return out;
}
const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

export class RoadProjection {
  constructor(height,{spacing=8,origin=[-1024,-1024],tolerance=.02}={}){
    if(typeof height!=='function'||!Number.isFinite(spacing)||spacing<=0||origin.length!==2||!origin.every(Number.isFinite)||!Number.isFinite(tolerance)||tolerance<0||tolerance>.04)
      throw Error('Invalid rendered road projection grid');
    this.height=height;this.spacing=spacing;this.origin=origin;this.tolerance=tolerance;
    this.cache=new Map();this.cells=new Map();this.hits=0;this.misses=0;this.splitTriangles=0;
  }
  get(key){const value=this.cache.get(key);if(value)this.hits++;return value;}
  set(key,batches){
    this.misses++;const projected=new Map();
    for(const [texture,batch] of batches)projected.set(texture,this.project(batch));
    this.cache.set(key,projected);return projected;
  }
  prune(keys){
    for(const key of this.cache.keys())if(!keys.has(key))this.cache.delete(key);
    // Cell heights are scratch for the current rebuild, not an ever-growing world cache.
    this.cells.clear();
  }
  cell(ix,iy){
    const key=`${ix}:${iy}`;if(this.cells.has(key))return this.cells.get(key);
    const s=this.spacing,x=this.origin[0]+ix*s,y=this.origin[1]+iy*s;
    const h=[this.height(x,y),this.height(x+s,y),this.height(x,y+s),this.height(x+s,y+s)];
    if(!h.every(Number.isFinite))throw Error('Invalid rendered terrain height');
    const cell={x,y,h};this.cells.set(key,cell);return cell;
  }
  pieces(triangle,bias){
    const s=this.spacing,[ox,oy]=this.origin;
    const minX=Math.floor((Math.min(...triangle.map(p=>p[0]))-ox)/s),maxX=Math.floor((Math.max(...triangle.map(p=>p[0]))-ox)/s);
    const minY=Math.floor((Math.min(...triangle.map(p=>p[1]))-oy)/s),maxY=Math.floor((Math.max(...triangle.map(p=>p[1]))-oy)/s);
    if((maxX-minX+1)*(maxY-minY+1)>64)throw Error('Road triangle exceeds projection cell bound');
    const pieces=[];let changed=false;
    for(let iy=minY;iy<=maxY;iy++)for(let ix=minX;ix<=maxX;ix++){
      const {x,y,h}=this.cell(ix,iy);let poly=triangle;
      for(const [axis,bound,sign] of [[0,x,1],[0,x+s,-1],[1,y,1],[1,y+s,-1]]){
        poly=clip(poly,axis,bound,sign);if(poly.length<3)break;
      }
      if(poly.length<3)continue;
      for(const lower of [true,false]){
        const half=clip(poly,2,x+y+s,lower?-1:1);if(half.length<3)continue;
        const projected=half.map(p=>{
          const fx=(p[0]-x)/s,fy=(p[1]-y)/s;
          const z=(lower?h[0]+(h[1]-h[0])*fx+(h[2]-h[0])*fy:
            h[3]+(h[2]-h[3])*(1-fx)+(h[1]-h[3])*(1-fy))+(p[5]??bias);
          if(Math.abs(z-p[2])>this.tolerance)changed=true;
          return [p[0],p[1],z,p[3],p[4],p[5]??bias];
        });
        pieces.push(projected);
      }
    }
    return changed?pieces:null;
  }
  project(batch){
    const vertices=new Map();
    const vertex=index=>{if(vertices.has(index))return vertices.get(index);const p=batch.positions.slice(index*3,index*3+3),v=[...p,...batch.uv.slice(index*2,index*2+2),p[2]-this.height(p[0],p[1])];vertices.set(index,v);return v;};
    const split=new Map();
    for(let at=0;at<batch.indices.length;at+=3){
      const triangle=batch.indices.slice(at,at+3).map(vertex);
      const bias=triangle[0][2]-this.height(triangle[0][0],triangle[0][1]);
      const pieces=this.pieces(triangle,bias);if(pieces)split.set(at,pieces);
    }
    if(!split.size)return batch;
    this.splitTriangles+=split.size;
    const out={positions:[],uv:[],indices:[]},original=new Map(),generated=new Map();
    const add=p=>{const index=out.positions.length/3;out.positions.push(...p.slice(0,3));out.uv.push(p[3],p[4]);return index;};
    const old=index=>{if(!original.has(index))original.set(index,add(vertex(index)));return original.get(index);};
    // Native ribbons can mirror their width. Keep opposite windings separate:
    // merging their normals would cancel them along shared atlas boundaries.
    const fresh=(p,winding)=>{const key=winding+':'+p.map(v=>v.toFixed(7)).join(':');if(!generated.has(key))generated.set(key,add(p));return generated.get(key);};
    for(let at=0;at<batch.indices.length;at+=3){
      const pieces=split.get(at);
      if(!pieces){out.indices.push(...batch.indices.slice(at,at+3).map(old));continue;}
      const winding=Math.sign(area(...batch.indices.slice(at,at+3).map(vertex)));
      for(const poly of pieces)for(let i=1;i+1<poly.length;i++)
        if(Math.abs(area(poly[0],poly[i],poly[i+1]))>EPS)out.indices.push(fresh(poly[0],winding),fresh(poly[i],winding),fresh(poly[i+1],winding));
    }
    return out;
  }
}
