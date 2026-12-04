import {nativeZoningCurveLength,offsetNativeZoningCurve} from './zoning-curves.js';
import {sampleNativeRoadCurve} from './zoning-road-projection.js';
// Installed routine 0085f9e0. Its caller supplies an explicit cubic chain,
// simulation width and world bounds. The result is a callback-style quad mesh;
// assigning persistent corner/parcel identities and lifecycle is separate.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const MARGIN=f(.1),INSET=f(.2),EPS=f(1.52587890625e-5),SMALL_STEP=f(.02);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export function nativeZoningGeometry(curves,{width,bounds,maxSpan=128}={}){
  if(!Array.isArray(curves)||curves.length>5000||!finite(width)||width<0||!finite(maxSpan)||maxSpan<0||!Array.isArray(bounds)||bounds.length!==6||!bounds.every(finite)||[0,1,2].some(i=>bounds[i]>bounds[i+3]))
    throw Error('Invalid native zoning geometry inputs');
  const vertices=[],quads=[],result={vertices,quads};
  if(!curves.length)return result;
  const lengths=curves.map(c=>nativeZoningCurveLength(c)),total=lengths.reduce((sum,n)=>add(n,sum),0);
  if(!Number.isFinite(total))throw Error('Nonfinite native zoning chain length');
  if(total<EPS)return result;
  const divisions=Math.trunc(mul(total,.125));
  if(divisions>0x7fffffff)throw Error('Native zoning chain exceeds refinement bounds');
  const baseStep=f(total/divisions),spanSquared=mul(f(maxSpan),f(maxSpan));
  const offset=add(mul(f(width),.5),MARGIN),positive=[],negative=[];
  for(let i=0;i<curves.length;i++){
    positive.push(offsetNativeZoningCurve(curves[i],offset));negative.push(offsetNativeZoningCurve(curves[i],f(-offset)));
    if(lengths[i]>0&&(!positive[i]||!negative[i]))throw Error('Degenerate native zoning offset');
  }
  bounds=bounds.map(f);
  const inside=p=>[0,1,2].every(i=>bounds[i]<=p[i]&&p[i]<=bounds[i+3]);
  const vertex=p=>{vertices.push([...p]);return vertices.length-1;};
  let part=0,along=INSET,initial=true,done=false,finalPass=false,previousA,previousB,normal;
  let idA=-1,idB=-1,iterations=0;
  do{
    if(++iterations>200000)throw Error('Native zoning geometry refinement did not converge');
    let advance=baseStep;
    const length=lengths[part];
    if(length>0){
      const t=f(along/length);
      if(t>=0&&t<=1){
        const a=sampleNativeRoadCurve(positive[part],t),b=sampleNativeRoadCurve(negative[part],t);
        const direction=a.derivative;
        const updateNormal=()=>{
          const square=add(mul(direction[0],direction[0]),mul(direction[1],direction[1]));
          const reciprocal=f(1/f(Math.sqrt(square)));
          normal=[mul(reciprocal,direction[1]),f(-mul(reciprocal,direction[0]))];
          if(!normal.every(Number.isFinite))throw Error('Degenerate native zoning tangent');
        };
        if(initial){previousA=a.point;previousB=b.point;updateNormal();initial=false;}
        else{
          const dx=sub(a.point[0],previousA[0]),dy=sub(a.point[1],previousA[1]);
          const distanceSquared=add(mul(dy,dy),mul(dx,dx));
          const progress=add(mul(dy,direction[1]),mul(dx,direction[0]));
          if(progress>MARGIN&&(distanceSquared>=64||(finalPass&&distanceSquared>=.25))){
            const deviationA=Math.abs(add(mul(normal[1],dy),mul(normal[0],dx)));
            const deviationB=Math.abs(add(mul(normal[1],sub(b.point[1],previousB[1])),mul(normal[0],sub(b.point[0],previousB[0]))));
            if(deviationA<1&&deviationB<1&&distanceSquared<=spanSquared&&idA!==-1&&idB!==-1){
              vertices[idA]=[...a.point];vertices[idB]=[...b.point];
            }else{
              let newA=-1,newB=-1;
              if([previousA,previousB,a.point,b.point].some(inside)){
                if(idA===-1)idA=vertex(previousA);
                if(idB===-1)idB=vertex(previousB);
                newA=vertex(a.point);newB=vertex(b.point);
                quads.push([newA,idA,idB,newB]);
              }
              previousA=a.point;previousB=b.point;updateNormal();idA=newA;idB=newB;
            }
          }else advance=mul(baseStep,SMALL_STEP);
        }
      }
    }
    if(part===curves.length-1&&Math.abs(sub(along,lengths[part]))<MARGIN)done=true;
    along=add(advance,along);
    while(part<curves.length&&along>lengths[part]){along=sub(along,lengths[part]);part++;}
    const last=curves.length-1;
    if(part===last&&add(along,INSET)>lengths[last])part++;
    if(part>=curves.length){
      if(!done){done=true;finalPass=true;}else finalPass=false;
      along=sub(lengths[last],INSET);part=last;
    }else if(done){finalPass=false;along=sub(lengths[last],INSET);part=last;}
  }while(finalPass||!done);
  return result;
}
