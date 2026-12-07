const f=Math.fround,buffer=new ArrayBuffer(4),view=new DataView(buffer);
function magicRound(value){view.setFloat32(0,f(f(value)+12582912),true);return(view.getInt32(0,true)+0xb4c00000)|0;}

// Exact bounded circle-region family from 00604790. Center/radius are
// already in the original map-grid coordinate system supplied by005cbae0.
export function nativeCircleMapRegion(center,radius,width,height){
 if(!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite)||!Number.isFinite(radius)||radius<1||radius>512||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2048||height>2048||center.some(n=>Math.abs(n)>1000000))throw Error('Original bounded circle-map inputs required');
 const [cx,cy]=center.map(f),r=f(radius),r2=f(r*r),spans=[];
 const start=Math.max(0,Math.min(height,Math.floor(f(cy-r)))),end=Math.max(0,Math.min(height,Math.ceil(f(cy+r))));
 for(let y=start;y<end;y++){
  const d=f(f(y+.5)-cy),square=f(r2-f(d*d));
  // The original sqrt's negative NaN converts both clipped columns to zero.
  if(square<0)continue;
  const half=f(Math.sqrt(square)),a=Math.max(0,Math.min(width,magicRound(f(cx-half)))),b=Math.max(0,Math.min(width,magicRound(f(cx+half))));
  if(a<b)spans.push([y,a,b]);
 }
 return spans;
}

export function nativeWorldCircleMapRegion(position,radius,playCell,width,height){
 if(!Array.isArray(position)||position.length!==2||!position.every(Number.isFinite)||!Array.isArray(playCell)||playCell.length!==6||!playCell.every(Number.isFinite)||playCell[3]<=playCell[0]||playCell[4]<=playCell[1])throw Error('Original Unit position and PlayCell required');
 const center=[0,1].map(axis=>Math.floor(f(f(f(f(position[axis])-f(playCell[axis]))/f(f(playCell[axis+3])-f(playCell[axis])))+.5)));
 return nativeCircleMapRegion(center,radius,width,height);
}

// 00601180 op15 reads Int32, clamps out-of-range selectors to region0,
// and replaces raw word14. It is not a resource-key specialization.
export function specializeUnitMapRegion(rule,intProperties,{complete=false}={}){
 if(!Array.isArray(rule?.propertyOperations)||!intProperties||typeof intProperties!=='object')throw Error('Original typed Int32 property state required');
 const result=structuredClone(rule),remaining=[];
 for(const op of result.propertyOperations){
  if(op.opId!==15){remaining.push(op);continue;}
  if(op.multiplier!==1||op.addend!==0||op.data32||op.data16||op.data8)throw Error('Unsupported native map-region property operation');
  const key=op.property.toString(16).padStart(8,'0');
  if(!Object.hasOwn(intProperties,key)){if(complete)continue;throw Error('Incomplete native Int32 property state');}
  const value=intProperties[key];if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)throw Error('Invalid original Int32 property value');
  result.raw[14]=value<0||value>3?0:value;
 }
 result.propertyOperations=remaining;return result;
}
