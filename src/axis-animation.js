// CPU counterpart of the recovered native shader, for explicit-phase checks.
// This does not choose a clock, loop mode, activation state or phase rate.
export function axisAnimate(position, axis, centre, phases) {
  if(position.length!==3||axis.length!==4||centre.length!==4||phases.length!==4||
      ![...position,...axis,...centre,...phases].every(Number.isFinite))
    throw Error("Invalid packed native animation input");
  const a=axis.slice(0,3).map(v=>v/127-1),channel=axis[3];
  if(!Number.isInteger(channel)||channel<0||channel>3)throw Error("Unsupported native animation phase channel");
  const t=phases[channel],pivot=centre.slice(0,3).map(v=>v/64);
  if(a.reduce((sum,v)=>sum+v*v,0)<.5)return position.map((v,i)=>v+pivot[i]*t);
  const angle=centre[3]*(16/32768)*t,s=Math.sin(angle)*Math.SQRT2,w=Math.cos(angle)*Math.SQRT2;
  const q=a.map(v=>v*s),v=position.map((value,i)=>value-pivot[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const inner=cross(q,v).map((value,i)=>value+w*v[i]),outer=cross(q,inner);
  return v.map((value,i)=>value+outer[i]+pivot[i]);
}
