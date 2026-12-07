const f=Math.fround,MAX=f(3.4028234663852886e38),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
// Complete 0071fb00 over an original route context. Source-unit path attachment
// is supplied by the native attachment adapter; straight-line distance is not
// a substitute for the two directional route-cost records.
export function nativeCarAgentTest(test,sourceUnit,{contextForSink,attachSource}={}){
 if(!test||!integer(test.typeId,0,0xffffffff)||!Array.isArray(test.range)||test.range.length!==2||!test.range.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)))||test.range[0]>test.range[1]||typeof contextForSink!=='function')throw Error('Original car agent test and context lookup required');
 const context=contextForSink(test.typeId);
 if(context===null)return false;
 if(!context||!integer(context.totalCount,-0x80000000,0x7fffffff))throw Error('Missing original car route-context capacity');
 if(context.totalCount<=0)return false;
 const [low,high]=test.range.map(f);
 // FLT_MAX differs from the worker's 7f7ffffe upper bound: only the exact
 // zero/FLT_MAX pair takes this capacity-only branch.
 if(low===0&&high===MAX)return true;
 if(typeof attachSource!=='function')throw Error('Original source-unit path attachment required');
 const path=attachSource(context,sourceUnit);
 if(path===null)return false;
 if(!integer(path,0,0x7fffffff)||!Array.isArray(context.costRecords)||context.costRecords.length!==2)throw Error('Original attached path and directional costs required');
 for(const rows of context.costRecords){
  const value=rows?.[path]?.value;
  if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Missing original car agent-test cost');
  const cost=Math.max(0,f(value));if(cost>=low&&cost<high)return true;
 }
 return false;
}
// 0083b7d0 tries the declared tests in order and accepts the first success.
// Its separate flag-40000000 fallback is outside these worker records.
export function nativeWorkerCanReach(rule,sourceUnit,providers){
 if(!Array.isArray(rule?.raw)||rule.raw.length!==36||(rule.raw[1]&0x40000000)||!Array.isArray(rule.agentTests)||rule.raw[32]!==rule.agentTests.length)throw Error('Unsupported native worker agent-test dispatch');
 return rule.agentTests.some(test=>nativeCarAgentTest(test,sourceUnit,providers));
}
