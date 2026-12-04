// Installed 10.3.4.0 routines 00624b10, 006262b0 and the projection in
// 007e2910. This evaluates an explicitly supplied cubic/parameter; it does
// not find the nearest road or generate frontage parcels.
const f = Math.fround, mul = (a,b)=>f(a*b), add=(a,b)=>f(a+b), sub=(a,b)=>f(a-b);
const EPS=f(1e-8), MIN_T=f(.001), MAX_T=f(.999);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function validateCurve(controls,t){
  if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))||!finite(t))
    throw Error('Expected native cubic controls and finite parameter');
}
function evaluate(controls,t){
  t=f(t);
  const t2=mul(t,t),t3=mul(t2,t),threeT=mul(t,3),threeT2=mul(t2,3),threeT3=mul(t3,3),sixT2=mul(t2,6),sixT=mul(mul(t,2),3),twelveT=mul(mul(t,2),6),nineT2=mul(threeT2,3);
  const w=[sub(add(sub(1,threeT),threeT2),t3),add(sub(threeT,sixT2),threeT3),sub(threeT2,threeT3),t3];
  const dw=[sub(sub(sixT,3),threeT2),add(sub(3,twelveT),nineT2),sub(sixT,nineT2),threeT2];
  const sum=(axis,weights)=>{
    const terms=controls.map((p,i)=>mul(f(p[axis]),weights[i]));
    // Original SSE sums the X row in control order, Y/Z in 2,1,3,0 order.
    return axis===0?add(add(add(terms[0],terms[1]),terms[2]),terms[3]):add(add(add(terms[2],terms[1]),terms[3]),terms[0]);
  };
  return {point:[0,1,2].map(a=>sum(a,w)),derivative:[0,1,2].map(a=>sum(a,dw))};
}
export function nativeRoadCurveFrame(controls,parameter){
  validateCurve(controls,parameter);
  const {point,derivative:d}=evaluate(controls,parameter);
  const length=f(Math.sqrt(add(add(add(mul(d[2],d[2]),mul(d[1],d[1])),mul(d[0],d[0])),EPS)));
  const reciprocal=f(1/length),tangent=d.map(n=>mul(n,reciprocal));
  const negX=f(-tangent[0]);
  const lateralLength=f(Math.sqrt(add(add(mul(negX,negX),mul(tangent[1],tangent[1])),EPS)));
  const lateralReciprocal=f(1/lateralLength);
  const lateral=[mul(tangent[1],lateralReciprocal),mul(negX,lateralReciprocal),mul(lateralReciprocal,0)];
  const normal=[sub(mul(lateral[1],tangent[2]),mul(lateral[2],tangent[1])),sub(mul(lateral[2],tangent[0]),mul(lateral[0],tangent[2])),sub(mul(lateral[0],tangent[1]),mul(lateral[1],tangent[0]))];
  return {point,lateral,tangent,normal};
}
export function sampleNativeRoadCurve(controls,parameter){
  validateCurve(controls,parameter);
  return evaluate(controls,parameter);
}
export function nativeZoningRoadProjection({point,controls,parameter,field0c}){
  if(!Array.isArray(point)||point.length!==3||!point.every(finite)||!finite(field0c))
    throw Error('Expected native query point and road field +0c');
  validateCurve(controls,parameter);
  const t=Math.max(MIN_T,Math.min(MAX_T,f(parameter)));
  const frame=nativeRoadCurveFrame(controls,t),v=frame.lateral,p=frame.point;
  const delta=point.map((n,i)=>sub(f(n),p[i]));
  const dot=add(add(mul(v[2],delta[2]),mul(v[1],delta[1])),mul(delta[0],v[0]));
  const sign=dot<0?-.5:.5;
  const length=f(Math.sqrt(add(add(mul(v[0],v[0]),mul(v[2],v[2])),mul(v[1],v[1]))));
  // Native degenerate geometry produces nonfinite values. Refuse that query
  // instead of inventing a perpendicular or submitting NaNs to the index.
  if(!length||!Number.isFinite(length))return null;
  const reciprocal=f(1/length),widthPlusMargin=add(f(field0c),1);
  const projected=v.map((n,i)=>add(p[i],mul(mul(mul(n,reciprocal),widthPlusMargin),sign)));
  if(!projected.every(Number.isFinite))return null;
  // The following spatial-query record consumes X/Y; its third word is an
  // integer sentinel, not a world-space Z coordinate.
  return {x:projected[0],y:projected[1],parameter:t};
}
