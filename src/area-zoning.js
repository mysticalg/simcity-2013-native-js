// Browser area-tool adapter. Original parcel-design/zoning rules remain
// unfinished; placements use the same recovered assets and road setbacks as
// the existing brush. Planning never writes city state or demolishes anything.
export function areaZonePlan(city,a,b,category){
 const fail=message=>({ok:false,message,lots:[]});
 if(!['r','c','i'].includes(category)||![a?.x,a?.y,b?.x,b?.y].every(Number.isFinite))return fail('Choose a residential, commercial or industrial area.');
 const bounds={minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)};
 const width=bounds.maxX-bounds.minX,height=bounds.maxY-bounds.minY;
 if(width>1024||height>1024)return fail('Zone a smaller area (up to 1,024 metres per side).');
 if(Math.max(Math.abs(bounds.minX),Math.abs(bounds.maxX),Math.abs(bounds.minY),Math.abs(bounds.maxY))>1024)return fail('Keep the area inside the city boundary.');
 const staged=Object.create(city);staged.lots=city.lots.slice();const lots=[],seen=new Set();
 const nx=Math.max(1,Math.ceil(width/16)),ny=Math.max(1,Math.ceil(height/16));
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  const point={x:bounds.minX+width*x/nx,y:bounds.minY+height*y/ny},lot=staged.parcel(point,category,0,undefined,true);
  if(!lot||lot.x<bounds.minX||lot.x>bounds.maxX||lot.y<bounds.minY||lot.y>bounds.maxY)continue;
  const key=[lot.x,lot.y,lot.angle,lot.asset].join(',');if(seen.has(key))continue;seen.add(key);
  if(staged.canPlace(lot))continue;
  if(staged.lots.length>=5000)return fail('This development city has reached its lot limit.');
  if(lots.length>=256)return fail('Zone a smaller area (up to 256 new lots at once).');
  staged.lots.push(lot);lots.push(lot);
 }
 return {ok:!!lots.length,lots,bounds,message:lots.length?`Zone ${lots.length} ${category==='r'?'residential':category==='c'?'commercial':'industrial'} lots · free · existing property kept`:'No clear road frontage in this area.'};
}
