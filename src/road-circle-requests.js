// Original 007de060 circle/ellipse arc-request construction. Alignment and
// terrain projection are supplied; 007dc960 must still build the arc geometry.
import {nativeRoadArcFrame} from './road-arc-frame.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export function prepareNativeCircleArcFrames(start,end,options,project){
 const requests=nativeCircleArcRequests(start,end,options,project);
 return {...requests,frames:requests.arcs.map(arc=>nativeRoadArcFrame(arc.start,arc.tangent,arc.end))};
}
export function nativeCircleArcRequests(start,end,options,project){
 const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
 const {basis,normalizationEpsilon,minimumExtent,radiusPadding,minimumAspectRatio,constrain,valid,reasonCode}=options??{};
 if(!vector(start)||!vector(end)||!vector(basis)||![normalizationEpsilon,minimumExtent,radiusPadding,minimumAspectRatio].every(finite)||normalizationEpsilon<=0||typeof constrain!=='boolean'||typeof valid!=='boolean'||!Number.isInteger(reasonCode)||reasonCode<0||reasonCode>0xffffffff||typeof project!=='function')throw Error('Invalid original circle request inputs');
 start=start.map(f);end=end.map(f);
 const inverse=f(1/f(Math.sqrt(add(add(mul(f(basis[0]),f(basis[0])),mul(f(basis[1]),f(basis[1]))),f(normalizationEpsilon))))),x=mul(inverse,f(basis[0])),y=mul(inverse,f(basis[1])),vx=f(-y),dx=sub(end[0],start[0]),dy=sub(end[1],start[1]);
 let along=add(mul(x,dx),mul(y,dy)),cross=add(mul(x,dy),mul(vx,dx));
 if(constrain){const size=Math.max(Math.abs(along),Math.abs(cross));along=along<0?f(-size):size;cross=cross<0?f(-size):size;}
 const result={arcs:[],projections:[],valid,reasonCode,finalDirection:null},a=Math.abs(along),b=Math.abs(cross);
 if(a<.5||b<.5)return result;
 const minimum=add(f(minimumExtent),f(radiusPadding));
 if(a<minimum||b<minimum){result.valid=false;result.reasonCode=0x10000;}
 if(result.valid&&f(Math.min(a,b)/Math.max(a,b))<f(minimumAspectRatio)){result.valid=false;result.reasonCode=0x10000;}
 const at=(px,py)=>{const input=[px,py,start[2]];result.projections.push(input);const p=project([px,py],start[2]);if(!vector(p))throw Error('Invalid original circle terrain projection');return p.map(f);};
 const first=at(start[0],start[1]),opposite=at(add(mul(mul(x,along),2),start[0]),add(mul(mul(y,along),2),start[1])),uX=mul(x,along),uY=mul(y,along),vX=mul(vx,cross),vY=mul(x,cross);
 const third=at(sub(add(uX,start[0]),vX),sub(add(uY,start[1]),vY)),fourth=at(add(add(uX,start[0]),vX),add(add(uY,start[1]),vY));
 const tangent=cross<=0?[f(-vx),f(-x),-0]:[vx,x,0],other=along<=0?[f(-f(basis[0])),f(-f(basis[1])),-0]:[f(basis[0]),f(basis[1]),0],neg=p=>p.map(n=>f(-n));
 result.arcs=[{start:first,tangent,end:fourth},{start:fourth,tangent:other,end:opposite},{start:opposite,tangent:neg(tangent),end:third},{start:third,tangent:neg(other),end:first}];result.finalDirection=[...tangent];return result;
}
