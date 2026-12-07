const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
//00624360's ordered coefficient transform, reused twice by737ef0.
function basis(a,b,c,d){const b3=mul(b,3),c3=mul(c,3),c6=mul(c,6),d3=mul(d,3);return[sub(add(sub(a,b3),c3),d),add(sub(b3,c6),d3),sub(c3,d3),d];}
//Complete00737ef0, including endpoint extrapolation. Its interior point
//accumulation differs from6243d0 and624b10; derivative ordering differs too.
export function nativePedestrianCurveSample(controls,parameter){
 if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))||!finite(parameter))throw Error('Original pedestrian cubic controls and finite parameter required');
 const t=f(parameter),c=controls.map(p=>p.map(f));
 if(t<0||t>1){const start=t<0?0:2,end=start+1,derivative=c[end].map((n,axis)=>sub(n,c[start][axis])),anchor=t<0?c[0]:c[3],distance=mul(t<0?t:sub(t,1),3);return {point:anchor.map((n,axis)=>add(mul(derivative[axis],distance),n)),derivative};}
 const t2=mul(t,t),w=basis(1,t,t2,mul(t2,t)),dw=basis(0,1,mul(t,2),mul(t2,3));
 const point=[0,1,2].map(axis=>{const v=c.map((p,i)=>mul(p[axis],w[i]));return axis===0?add(add(add(v[2],v[3]),v[0]),v[1]):add(add(add(v[1],v[2]),v[3]),v[0]);});
 const derivative=[0,1,2].map(axis=>{const v=c.map((p,i)=>mul(p[axis],dw[i]));return add(add(add(v[1],v[2]),v[3]),v[0]);});
 return {point,derivative};
}
