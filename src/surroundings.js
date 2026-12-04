// Bounded display terrain outside the buildable square. Input samples come
// from the original regional F0 tiles; this adds no simulation state.
export class SurroundingsField {
  constructor(buffer,descriptor,city){
    if(descriptor?.format!=="f32-ring-le"||descriptor.size!==193||descriptor.spacing!==16||
        descriptor.origin?.[0]!==-1536||descriptor.origin?.[1]!==-1536||descriptor.innerHalfExtent!==1024||buffer.byteLength!==84480)
      throw Error("Invalid original surroundings field");
    this.size=193;this.spacing=16;this.origin=[-1536,-1536];this.city=city;
    this.values=new Float32Array(this.size*this.size);const bytes=new DataView(buffer);let at=0;
    for(let iy=0;iy<this.size;iy++)for(let ix=0;ix<this.size;ix++){
      const x=-1536+ix*16,y=-1536+iy*16;
      const value=Math.abs(x)<1024&&Math.abs(y)<1024?city.height(x,y):bytes.getFloat32((at++)*4,true);
      if(!Number.isFinite(value))throw Error("Nonfinite original surroundings height");
      this.values[iy*this.size+ix]=value;
    }
  }
  height(x,y){
    // Match every existing 8m city edge vertex, including the clamped outer
    // city row. Only the display seam uses city heights; regional data is intact.
    if(Math.abs(x)<=1024&&Math.abs(y)<=1024)return this.city.height(x,y);
    const px=Math.max(0,Math.min(192,(x+1536)/16)),py=Math.max(0,Math.min(192,(y+1536)/16));
    const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
    const read=(x,y)=>this.values[Math.min(y,192)*193+Math.min(x,192)];
    const a=read(ix,iy),b=read(ix+1,iy),c=read(ix,iy+1),d=read(ix+1,iy+1);
    return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
  }
}
export function surroundingsGeometry(field){
  const positions=[],indices=[],vertices=new Map();
  const vertex=(x,y)=>{
    const key=x+":"+y;if(vertices.has(key))return vertices.get(key);
    const index=positions.length/3;positions.push(x,y,field.height(x,y));vertices.set(key,index);return index;
  };
  const seam=(a,b)=>Math.abs(a[0])<=1024&&Math.abs(a[1])<=1024&&Math.abs(b[0])<=1024&&Math.abs(b[1])<=1024&&
    ((Math.abs(a[0])===1024&&a[0]===b[0])||(Math.abs(a[1])===1024&&a[1]===b[1]));
  for(let y=-1536;y<1536;y+=16)for(let x=-1536;x<1536;x+=16){
    if(x>=-1024&&x<1024&&y>=-1024&&y<1024)continue;
    const p=[[x,y],[x+16,y],[x+16,y+16],[x,y+16]],v=p.map(q=>vertex(...q));
    const edge=p.findIndex((a,i)=>seam(a,p[(i+1)%4]));
    if(edge<0)indices.push(v[0],v[1],v[3],v[1],v[2],v[3]);
    else{
      const a=edge,b=(edge+1)%4,c=(edge+2)%4,d=(edge+3)%4;
      const middle=vertex((p[a][0]+p[b][0])/2,(p[a][1]+p[b][1])/2);
      indices.push(v[c],v[d],v[a],v[c],v[a],middle,v[c],middle,v[b]);
    }
  }
  return {positions:new Float32Array(positions),indices:new Uint16Array(indices)};
}
