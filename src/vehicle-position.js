// 0083c940 from the handler table registered for 54abdf8c (Vehicle).
// This reads an existing agent pose. It neither advances nor creates an agent.
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
export function nativeTransportDisplayPosition(handler,position,direction,shapeRange){
 if(!Number.isInteger(handler)||handler<0||handler>0xffffffff||!vector(position))throw Error('Invalid original transport position record');
 position=position.map(f);
 if(handler===0xcad37bd0)return {written:true,position};
 if(!vector(direction)||!Array.isArray(shapeRange)||shapeRange.length!==2||!shapeRange.every(vector))throw Error('Missing original transport direction or shape range');
 direction=direction.map(f);shapeRange=shapeRange.map(p=>p.map(f));
 if(shapeRange[0][0]>shapeRange[1][0])return {written:false};
 const midX=mul(add(shapeRange[1][0],shapeRange[0][0]),.5),midY=mul(add(shapeRange[1][1],shapeRange[0][1]),.5),radius=mul(f(Math.sqrt(add(mul(midY,midY),mul(midX,midX)))),midY>0?1:-1);
 const inverse=f(1/f(Math.sqrt(add(add(add(mul(direction[0],direction[0]),mul(direction[1],direction[1])),mul(direction[2],direction[2])),f(1e-8)))));
 const result=position.map((n,i)=>add(n,mul(mul(direction[i],inverse),radius)));
 if(!result.every(finite))throw Error('Nonfinite original transport display position');
 return {written:true,position:result};
}
