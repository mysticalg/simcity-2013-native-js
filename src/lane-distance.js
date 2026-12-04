// Original 006c4f50 / 006c5060 vehicle lane cursor: ten samples, not the
// separately recovered eight-sample zoning/frontage distance representation.
import{nativeDrawingCurvePoint}from'./road-drawing-shapes.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
export const NATIVE_LANE_DISTANCE_SAMPLES=10,NATIVE_LANE_PARAMETER_STEP=f(.1);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function validate(samples,value,direction){
 if(!finite(value)||![0,1].includes(direction))throw Error('Invalid original lane distance input');
 if(samples===null)return null;
 if(!Array.isArray(samples)||samples.length!==10||samples.some(n=>!finite(n)||n<0))throw Error('Missing original ten-sample lane distance table');
 const table=samples.map(f);if(table.some((n,i)=>i&&n<table[i-1]))throw Error('Unordered original lane distance table');return table;
}
function distanceAt(table,t,direction){
 if(table===null)return 0;
 const total=table[9];if(t>=1)return direction===0?total:0;if(t<=0)return direction===1?total:0;
 const i=Math.trunc(mul(t,10)),fraction=mul(sub(t,mul(i,NATIVE_LANE_PARAMETER_STEP)),10);
 if(i===0)return direction===0?mul(table[0],fraction):sub(total,mul(table[0],fraction));
 const span=sub(table[i],table[i-1]);
 return direction===0?add(mul(span,fraction),table[i-1]):add(mul(span,sub(1,fraction)),sub(total,table[i]));
}
function parameterAt(table,distance,direction){
 if(table===null)return {parameter:direction===0?1:0,overflow:0};
 if(distance<0)return {parameter:direction,overflow:-distance};
 const total=table[9],step=NATIVE_LANE_PARAMETER_STEP;
 if(distance>total)return {parameter:direction===0?1:0,overflow:sub(distance,total)};
 if(direction===0){
  for(let i=0;i<10;i++)if(distance<table[i])return {parameter:i===0?mul(div(distance,table[0]),step):add(mul(div(sub(distance,table[i-1]),sub(table[i],table[i-1])),step),mul(i,step)),overflow:0};
  return {parameter:1,overflow:0};
 }
 let previous=0;
 for(let i=8;i>=-1;i--){
  const next=i===-1?total:sub(total,table[i]);
  if(distance<next)return {parameter:i===-1?sub(step,mul(div(sub(distance,previous),table[0]),step)):sub(mul(i+2,step),mul(div(sub(distance,previous),sub(table[i+1],table[i])),step)),overflow:0};
  previous=next;
 }
 return {parameter:0,overflow:0};
}
function checked(result){if(!Object.values(result).every(finite))throw Error('Nonfinite original lane distance result');return result;}
export function nativeLaneDistanceAt(samples,parameter,direction=0){const table=validate(samples,parameter,direction),result=distanceAt(table,f(parameter),direction);if(!finite(result))throw Error('Nonfinite original lane distance result');return result;}
export function nativeLaneParameterAt(samples,distance,direction=0){return checked(parameterAt(validate(samples,distance,direction),f(distance),direction));}
export function nativeLaneAdvance(samples,{parameter,direction,travel}){
 if(!finite(travel)||travel<0)throw Error('Invalid original lane travel distance');
 const table=validate(samples,parameter,direction),distance=add(distanceAt(table,f(parameter),direction),f(travel));
 return checked(parameterAt(table,distance,direction));
}
// Complete 006c68e0. The source increments float32 t ten times and clamps;
// replacing that sequence by i/10 changes cumulative samples on real curves.
export function nativeLaneCurveSamples(controls){
 let previous=nativeDrawingCurvePoint(controls,0),parameter=0,total=0;const samples=[];
 for(let i=0;i<10;i++){
  parameter=Math.min(1,add(parameter,NATIVE_LANE_PARAMETER_STEP));
  const point=nativeDrawingCurvePoint(controls,parameter),delta=previous.map((n,axis)=>sub(n,point[axis]));
  const squared=add(add(mul(delta[2],delta[2]),mul(delta[1],delta[1])),mul(delta[0],delta[0]));
  total=add(f(Math.sqrt(squared)),total);if(!finite(total))throw Error('Nonfinite original lane sample table');samples.push(total);previous=point;
 }
 return samples;
}
