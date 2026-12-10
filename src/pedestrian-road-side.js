import{nativeGraphPathCurve}from'./graph-construction.js';
import{pedestrianRoadSideAxis}from'./pedestrian-road-side-runtime.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite),threshold=2**-16;
const cross=(a,b)=>[sub(mul(a[1],b[2]),mul(a[2],b[1])),sub(mul(a[2],b[0]),mul(a[0],b[2])),sub(mul(a[0],b[1]),mul(a[1],b[0]))],square=v=>add(add(mul(v[0],v[0]),mul(v[2],v[2])),mul(v[1],v[1]));
//Complete73C870's conditional linearization of collinear authored cubics.
//The private73CC40 unconditionally linearizes tangent paths; this does not.
export function nativePedestrianPublicPathCurve(graph,path){
 const curve=nativeGraphPathCurve(graph,path),record=graph.paths[path];if(record.tangents[0]===-1&&record.tangents[1]===-1)return curve;
 const last=curve[3],first=curve[0],a=last.map((n,i)=>sub(n,curve[2][i])),b=curve[1].map((n,i)=>sub(n,first[i])),c=last.map((n,i)=>sub(n,first[i]));
 if(square(cross(b,a))<threshold&&square(cross(c,b))<threshold&&square(cross(c,a))<threshold&&square(c.map((n,i)=>sub(n,mul(b[i],3))))>threshold&&square(c.map((n,i)=>sub(n,mul(a[i],3))))>threshold){const one=f(1/3),two=f(2/3);curve[1]=first.map((n,i)=>add(mul(last[i],one),mul(n,two)));curve[2]=first.map((n,i)=>add(mul(last[i],two),mul(n,one)));}return curve;
}
//Complete737D30 point evaluation/extrapolation. Its sum is1,3,2,0 for all
//axes, distinct from737EF0 and the combined624B10 pose evaluator.
export function nativePedestrianPublicCurvePoint(curve,parameter){
 if(!Array.isArray(curve)||curve.length!==4||!curve.every(vector)||!finite(parameter))throw Error('Original public pedestrian cubic and parameter required');const t=f(parameter);
 if(t<0||t>1){const a=t<0?0:2,b=a+1,anchor=t<0?curve[0]:curve[3],distance=mul(t<0?t:sub(t,1),3);return anchor.map((n,i)=>add(mul(sub(curve[b][i],curve[a][i]),distance),n));}
 const other=sub(1,t),otherSquared=mul(other,other),squared=mul(t,t),weights=[mul(otherSquared,other),mul(mul(otherSquared,t),3),mul(mul(other,squared),3),mul(squared,t)];return[0,1,2].map(axis=>{const v=curve.map((p,i)=>mul(p[axis],weights[i]));return add(add(add(v[1],v[3]),v[2]),v[0]);});
}
//Complete73D400/73D5F0 after their actual public/private curve getter. The
//real primary row endpoint identities, source parameter and capturedFE60E8
//orientation vector determine±1; direction alone is not a sidewalk choice.
export function nativePedestrianRoadSideSign(state,path,direction,position,parameter,{axis=pedestrianRoadSideAxis,pathCurve}={}){
 const row=state?.primary?.[path],graph=state?.roadGraph;if(!Number.isInteger(path)||path<0||![0,1].includes(direction)||!Array.isArray(row?.nodes)||row.nodes.length!==2||!Array.isArray(graph?.nodePositions)||!vector(position)||!vector(axis)||!finite(parameter))throw Error('Original public walker endpoint, position, curve and orientation owners required');const endpoints=row.nodes.map(index=>{if(!Number.isInteger(index)||index<0||!vector(graph.nodePositions[index]))throw Error('Original public walker endpoint position required');return graph.nodePositions[index];});
 const delta=endpoints[direction^1].map((n,i)=>sub(n,endpoints[direction][i])),inverse=f(1/f(Math.sqrt(add(add(add(mul(delta[2],delta[2]),mul(delta[1],delta[1])),mul(delta[0],delta[0])),f(1e-8))))),heading=delta.map(n=>mul(n,inverse));
 const curve=pathCurve?pathCurve(path):nativePedestrianPublicPathCurve(graph,path),point=nativePedestrianPublicCurvePoint(curve,parameter),offset=position.map((n,i)=>sub(n,point[i])),magnitude=f(1/f(Math.sqrt(add(add(add(mul(offset[2],offset[2]),mul(offset[1],offset[1])),mul(offset[0],offset[0])),f(1e-8))))),normal=cross(heading,axis);
 const dot=add(add(mul(normal[2],mul(offset[2],magnitude)),mul(normal[1],mul(offset[1],magnitude))),mul(normal[0],mul(magnitude,offset[0])));return dot>0?1:-1;
}
