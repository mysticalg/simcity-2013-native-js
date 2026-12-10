// 00825410 connected tangent/angle collection, 0051e110 oriented unit angle,
// and 00829600 four-slot arm layout. Runtime angle constants are explicit;
// this does not generate the junction polygon or cap extra connected roads.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
function constants(c){
  if(!c||![c.quarterTurn,c.halfTurn,c.fullTurn,c.anglePi,c.orientedFullTurn].every(finite)||!(f(c.quarterTurn)>0&&f(c.halfTurn)>f(c.quarterTurn)&&f(c.fullTurn)>f(c.halfTurn)&&f(c.anglePi)>0&&f(c.orientedFullTurn)>0))throw Error('Missing native junction angle constants');
  return Object.fromEntries(['quarterTurn','halfTurn','fullTurn','anglePi','orientedFullTurn'].map(k=>[k,f(c[k])]));
}
export function nativeOrientedUnitAngle(a,b,orientation,{fullTurn}={}){
  if(![a,b,orientation].every(vec)||!finite(fullTurn)||f(fullTurn)<=0)throw Error('Invalid native oriented-angle inputs');
  return orientedUnitAngle(a,b,orientation,fullTurn);
}
function orientedUnitAngle(a,b,orientation,fullTurn){
  a=a.map(f);b=b.map(f);orientation=orientation.map(f);
  if(a.every((n,i)=>n===b[i]))return 0;
  const cross=[f(f(b[2]*a[1])-f(b[1]*a[2])),f(f(b[0]*a[2])-f(b[2]*a[0])),f(f(b[1]*a[0])-f(b[0]*a[1]))];
  const sign=f(f(f(cross[2]*orientation[2])+f(cross[1]*orientation[1]))+f(cross[0]*orientation[0]));
  const dot=f(f(f(b[2]*a[2])+f(b[0]*a[0]))+f(b[1]*a[1]));
  const angle=Math.acos(Math.max(-1,Math.min(1,dot)));
  // The source acos return/subtraction remains x87 until its caller's float
  // store. Host libm may differ at exceptional rounding boundaries.
  return f(sign>0?angle:f(fullTurn)-angle);
}
//Complete0051F0F0. Unlike tangent collection, this normalization has NO
//epsilon. A finite zero derivative therefore produces transient NaN, which
//the original caller consumes with unordered Float comparisons. Preserve it;
//do not replace it with an invented direction or a numeric angle.
export function nativeOrientedAngle(a,b,orientation,{fullTurn}={}){
  if(![a,b,orientation].every(vec)||!finite(fullTurn)||f(fullTurn)<=0)throw Error('Invalid native normalizing-angle inputs');
  const normalize=v=>{v=v.map(f);const square=f(f(f(v[0]*v[0])+f(v[1]*v[1]))+f(v[2]*v[2])),scale=f(1/f(Math.sqrt(square)));return v.map(value=>f(value*scale));};
  return orientedUnitAngle(normalize(a),normalize(b),orientation,fullTurn);
}
export function collectNativeJunctionArms(s,connections,{referenceVector,orientationVector,angleConstants}={}){
  const c=constants(angleConstants);
  if(!(s?.segments instanceof Map)||!Array.isArray(s.tangents)||!Array.isArray(connections)||connections.length>4||connections.some(n=>!Number.isInteger(n)||n<0||n>0x7fffffff)||![referenceVector,orientationVector].every(vec))throw Error('Invalid native junction arm inputs');
  return connections.map(encoded=>{
    const segmentIndex=encoded>>1,endpoint=encoded&1,row=s.segments.get(segmentIndex),index=row?.[endpoint?'endTangent':'startTangent'],v=Number.isInteger(index)&&index>=0?s.tangents[index]:null;
    if(!vec(v))throw Error('Unavailable native junction tangent');
    const direction=v.map(n=>endpoint?f(f(n)*-1):f(n));
    const squared=f(f(f(direction[2]*direction[2])+f(direction[0]*direction[0]))+f(direction[1]*direction[1]));
    const scale=f(1/f(Math.sqrt(f(squared+f(1e-8))))),unit=direction.map(n=>f(n*scale));
    if(!unit.every(finite))throw Error('Nonfinite native junction tangent');
    return {encoded,segmentIndex,endpoint,direction:unit,angle:nativeOrientedUnitAngle(referenceVector,unit,orientationVector,{fullTurn:c.orientedFullTurn})};
  });
}
function absoluteAngleDistance(a,b,anglePi){
  const period=f(anglePi*2),delta=a-b;
  // 0051d2f0 stores delta as float, while its floor argument is double and
  // retains the initial x87 subtraction through division.
  return f(Math.abs(f(delta)-Math.floor(delta/period+.5)*period));
}
export function layoutNativeJunctionArms(angles,angleConstants){
  const c=constants(angleConstants);
  if(!Array.isArray(angles)||angles.length>4||!angles.every(finite))throw Error('Invalid native junction arm angles');
  angles=angles.map(f);const n=angles.length;
  if(n===2){
    const delta=f(angles[1]-angles[0]),q=f(delta/c.fullTurn),normalized=f(delta-f(Math.floor(q)*c.fullTurn));
    const a=Math.abs(f(normalized-c.quarterTurn)),b=Math.abs(f(normalized-c.halfTurn)),d=Math.abs(f(f(c.fullTurn-normalized)-c.quarterTurn));
    if(a>b&&d>b)return {slotCount:4,order:[0,1],slots:[0,2]};
    return {slotCount:4,order:d>a?[0,1]:[1,0],slots:[0,1]};
  }
  const sorted=angles.map((angle,index)=>({angle,index})).sort((a,b)=>a.angle-b.angle);
  let best=0,bestError=f(3.4028234663852886e38);
  for(let i=0;i<n;i++){
    const gap=absoluteAngleDistance(sorted[i].angle,sorted[(i+2)%n].angle,c.anglePi),error=Math.abs(f(gap-c.halfTurn));
    if(error<bestError){bestError=error;best=i;}
  }
  return {slotCount:4,order:sorted.map((_,i)=>sorted[(i+best)%n].index),slots:angles.map((_,i)=>i)};
}
