// Rectangle candidate lines from 007ddcc0. The native nearby-road basis query
// (007ccc00), per-line grading/validation (007dc3f0) and commit are external.
// This is an internal geometry component, not a replacement road-input tool.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
// 00609cd0 / 0060a160 and the ring termination in 007c9cb0. Encoded
// connections retain their endpoint bit; adjacency is not sorted by angle.
export function nativeRoadConnectionRing(nodeHeads,segments,nodeIndex){
  if(!Array.isArray(nodeHeads)||!Number.isInteger(nodeIndex)||nodeIndex<0||nodeIndex>=nodeHeads.length||!(segments instanceof Map))throw Error('Invalid original road node');
  const valid=n=>Number.isInteger(n)&&(n===-1||(n>=0&&n<=0x7fffffff));
  const first=nodeHeads[nodeIndex];if(!valid(first))throw Error('Invalid original road connection head');
  const result=[],seen=new Set();let connection=first;
  while(connection!==-1){
    if(seen.has(connection)){if(connection===first)break;throw Error('Original road adjacency entered a different cycle');}
    seen.add(connection);result.push(connection);
    const row=segments.get(connection>>1),next=row?.nextConnections?.[connection&1];
    if(!valid(next))throw Error('Missing original road endpoint adjacency');connection=next;
  }
  return result;
}
// 007ccc00: query committed transport first, then the preview transport when
// enabled. A preview hit contributes orientation but never committed path IDs.
export function resolveNativeRoadDrawingBasis({defaultBasis,queryCommitted,queryPreview,allowPreview=true}={}){
  if(!Array.isArray(defaultBasis)||defaultBasis.length!==3||!defaultBasis.every(finite)||typeof queryCommitted!=='function'||typeof allowPreview!=='boolean'||(allowPreview&&typeof queryPreview!=='function'))throw Error('Invalid original road basis providers');
  const initial={basis:defaultBasis.map(f),pathA:-1,pathB:-1};
  for(const [index,query] of [queryCommitted,...(allowPreview?[queryPreview]:[])].entries()){
    const result=query(structuredClone(initial));
    if(result==null)continue;
    if(!Array.isArray(result.basis)||result.basis.length!==3||!result.basis.every(finite)||![result.pathA,result.pathB].every(n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff))throw Error('Invalid original road basis query result');
    return {basis:result.basis.map(f),pathA:index===0?result.pathA:-1,pathB:index===0?result.pathB:-1};
  }
  return initial;
}
export function nativeRectangleRoadLines(start,end,{basis,minimumExtent,normalizationEpsilon,constrain=false}={}){
  if(![start,end].every(p=>Array.isArray(p)&&p.length===2&&p.every(finite))||
     !Array.isArray(basis)||basis.length!==3||!basis.every(finite)||
     !finite(minimumExtent)||minimumExtent<0||!finite(normalizationEpsilon)||normalizationEpsilon<0||typeof constrain!=='boolean')
    throw Error('Invalid original rectangle construction inputs');
  [start,end]=[start,end].map(p=>p.map(f));basis=basis.map(f);minimumExtent=f(minimumExtent);normalizationEpsilon=f(normalizationEpsilon);
  const dx=sub(end[0],start[0]),dy=sub(end[1],start[1]);
  const denominator=f(Math.sqrt(add(add(mul(basis[0],basis[0]),mul(basis[1],basis[1])),normalizationEpsilon)));
  const inverse=f(1/denominator),ux=mul(inverse,basis[0]),uy=mul(inverse,basis[1]),vx=f(-uy);
  let along=add(mul(uy,dy),mul(ux,dx)),across=add(mul(dy,ux),mul(vx,dx));
  if(constrain){const extent=Math.max(Math.abs(along),Math.abs(across));along=along<0?f(-extent):extent;across=across<0?f(-extent):extent;}
  if(![ux,uy,vx,along,across].every(finite))throw Error('Nonfinite original rectangle construction');
  const hasAlong=minimumExtent<Math.abs(along),hasAcross=minimumExtent<Math.abs(across),lines=[];
  if(hasAlong){
    const x=mul(ux,along),y=mul(uy,along);
    for(let i=0;i<1+Number(hasAcross);i++){
      const from=i===0?[...start]:[add(mul(vx,across),start[0]),add(mul(ux,across),start[1])];
      lines.push({from,to:[add(x,from[0]),add(y,from[1])]});
    }
  }
  if(hasAcross){
    const x=mul(vx,across),y=mul(ux,across);
    for(let i=0;i<1+Number(hasAlong);i++){
      const from=i===0?[...start]:[add(mul(ux,along),start[0]),add(mul(uy,along),start[1])];
      lines.push({from,to:[add(x,from[0]),add(y,from[1])]});
    }
  }
  if(lines.some(line=>[...line.from,...line.to].some(n=>!finite(n))))throw Error('Nonfinite original rectangle candidates');
  return lines;
}
