const f=Math.fround,MAX=f(3.4028234663852886e38),signed=value=>Number.isInteger(value)&&value>=0&&value<=0x7fffffff;
//Whole83D270, walkerD26DB4+84. Unlike Vehicle71FB00's directional
//PER-PATH cost vectors, this reads the two real endpoint POINT records from
//its own context+10 table, through graph+7C[path].nodes. Vehicle costs are
//not interchangeable with this original walker route state.
export function nativePedestrianAgentTest(test,sourceUnit,{contextForSink,attachSource,graph}={}){
 if(!Number.isInteger(test?.typeId)||test.typeId<0||test.typeId>0xffffffff||!Array.isArray(test.range)||test.range.length!==2||!test.range.every(value=>Number.isFinite(value)&&Number.isFinite(f(value)))||test.range[0]>test.range[1]||typeof contextForSink!=='function')throw Error('Original pedestrian agent test and context owner required');
 const context=contextForSink(test.typeId);if(context===null)return false;
 if(!Number.isInteger(context?.totalCount)||context.totalCount< -0x80000000||context.totalCount>0x7fffffff)throw Error('Actual pedestrian route-context capacity required');if(context.totalCount<=0)return false;
 const[low,high]=test.range.map(f);if(low===0&&high===MAX)return true;
 if(typeof attachSource!=='function')throw Error('Original pedestrian source Unit projection required');const path=attachSource(context,sourceUnit);if(path===null)return false;
 const endpoints=graph?.paths?.[path]?.nodes;if(!signed(path)||!Array.isArray(endpoints)||endpoints.length!==2||!endpoints.every(signed)||!Array.isArray(context.nodeCosts))throw Error('Original pedestrian path endpoints and POINT cost records required');
 for(const node of endpoints){const value=context.nodeCosts[node]?.value;if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original pedestrian endpoint route cost required');const cost=Math.max(0,f(value));if(cost>=low&&cost<high)return true;}
 return false;
}
