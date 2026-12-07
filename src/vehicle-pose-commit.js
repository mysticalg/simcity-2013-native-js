const f = Math.fround, add = (a,b) => f(a+b), sub = (a,b) => f(a-b), mul = (a,b) => f(a*b);
const finite = n => Number.isFinite(n) && Number.isFinite(f(n));
const vector = p => Array.isArray(p) && p.length === 3 && p.every(finite);

// Complete combined evaluation 00624b10. Its x accumulation order differs
// from y/z and from the separate 006243d0 point evaluator used by lane tables.
export function nativeVehicleCurvePoseSample(controls, parameter) {
  if (!Array.isArray(controls) || controls.length !== 4 || !controls.every(vector) || !finite(parameter))
    throw Error('Original vehicle pose cubic and parameter required');
  const p = controls.map(v=>v.map(f)), t=f(parameter), square=mul(t,t), cube=mul(square,t), threeSquare=mul(square,3), sixT=mul(mul(t,2),3);
  const a=sub(add(sub(1,mul(t,3)),threeSquare),cube);
  const b=add(sub(mul(t,3),mul(square,6)),mul(cube,3));
  const c=sub(threeSquare,mul(cube,3));
  const da=sub(sub(sixT,3),threeSquare), db=add(sub(3,mul(mul(t,2),6)),mul(threeSquare,3)), dc=sub(sixT,mul(threeSquare,3));
  const combine=(weights,xOrder)=>[0,1,2].map(axis=>{
    const order=axis===0?xOrder:[2,1,3,0], terms=p.map((point,i)=>mul(point[axis],weights[i]));
    return add(add(add(terms[order[0]],terms[order[1]]),terms[order[2]]),terms[order[3]]);
  });
  return {position:combine([a,b,c,cube],[0,1,2,3]),direction:combine([da,db,dc,threeSquare],[0,1,2,3])};
}

// Ordinary-road and non-drone entry-curve branches of 0072ae80. Queue/common/agent objects are
// caller-owned. Pending parameter/lane fields commit only after pose writes.
// The Boolean result is retained without assigning a guessed lifecycle role.
export function nativeVehicleCommitRoadPoses(state) {
  if (!Array.isArray(state?.records) || state.records.length>100000 || typeof state.getAgent!=='function' ||
      typeof state.getCommon!=='function' || ![0,1].includes(state.direction) ||
      typeof state.leftHandTraffic!=='boolean' || ![state.laneWidth,state.laneOffset,state.stoppedTimeLimit].every(finite) ||
      !vector(state.orientationReference) || !vector(state.verticalFallback)) throw Error('Original vehicle pose queue and providers required');
  const sign=state.direction===0?1:-1,reference=state.orientationReference.map(f),fallback=state.verticalFallback.map(f);
  let result=true;
  for (const record of state.records) {
    if (!Number.isInteger(record?.agentId) || record.agentId < -0x80000000 || record.agentId > 0x7fffffff ||
        !['previousParameter','nextParameter','previousLane','nextLane'].every(key=>finite(record[key])))
      throw Error('Original vehicle queue pose record required');
    if (record.agentId<0) {result=false;continue;}
    const agent=state.getAgent(record.agentId), common=state.getCommon(record.agentId);
    if (!Number.isInteger(agent?.flags) || agent.flags<0 || agent.flags>0xffffffff ||
        agent.flags&((1<<10)|(1<<22)) || !finite(agent.angle194) || !finite(agent.stoppedTime) ||
        !common || !vector(common.position) || !vector(common.direction)) throw Error('Original ordinary-road vehicle pose state required');
    const entry=(agent.flags&(1<<17))!==0;
    if(entry&&(!Number.isInteger(state.handlerIdentity)||state.handlerIdentity<0||state.handlerIdentity>0xffffffff||state.handlerIdentity===0xcad37bd0||!finite(agent.field178)))throw Error('Original non-drone entry-curve pose state required');
    if (!(agent.flags&2) && f(agent.stoppedTime)<f(state.stoppedTimeLimit)) result=false;
    let {position,direction}=nativeVehicleCurvePoseSample(entry?agent.curve:state.controls,entry?agent.field178:record.nextParameter);
    if(!entry){
    const square=add(add(add(mul(direction[2],direction[2]),mul(direction[1],direction[1])),mul(direction[0],direction[0])),f(1e-8));
    const inverse=f(1/f(Math.sqrt(square)));
    const dot=add(add(mul(mul(direction[1],inverse),reference[1]),mul(mul(direction[2],inverse),reference[2])),mul(mul(inverse,direction[0]),reference[0]));
    if (dot===1) direction=[...fallback];
    agent.angle1a4=0;
    const perpendicularX=direction[1],perpendicularY=f(-direction[0]);
    const lateralInverse=f(1/f(Math.sqrt(add(add(mul(perpendicularY,perpendicularY),mul(perpendicularX,perpendicularX)),f(1e-8)))));
    const lateral=mul(mul(add(mul(f(record.nextLane),f(state.laneWidth)),f(state.laneOffset)),state.leftHandTraffic?-1:1),sign);
    position=[add(mul(mul(perpendicularX,lateralInverse),lateral),position[0]),add(position[1],mul(mul(perpendicularY,lateralInverse),lateral)),add(mul(mul(lateralInverse,0),lateral),position[2])];
    }else agent.angle1a4=0;
    if(f(agent.angle194)!==0){
      // 0072ae80 rotates the heading after applying lateral position. Its
      // other two Euler angles are explicitly zero in this branch.
      const sine=f(Math.sin(f(agent.angle194))),cosine=f(Math.cos(f(agent.angle194))),x=direction[0],y=direction[1];
      direction=[add(mul(cosine,x),mul(f(-sine),y)),add(mul(cosine,y),mul(sine,x)),direction[2]];
    }
    for(let i=0;i<3;i++){
      common.position[i]=position[i];
      common.direction[i]=mul(direction[i],entry?1:sign);
    }
    record.previousParameter=f(record.nextParameter);
    record.previousLane=f(record.nextLane);
  }
  return result;
}
