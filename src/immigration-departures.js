import {countBinRule,runBinRule} from './bin-rules.js';
import {createTransactionInventory} from './transactions.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const families=[
 ['2d34dc02','2a7bb0e5',0x31ed442d],['2d34dc01','adcf5658',0x31ed442e],['2d34dc00','223b8ea3',0x31ed442f],
 ['3b2ca349','80381ca0',0x23f3e9e6],['3b2ca34a','a38e8fed',0x23f3e9e5],['3b2ca34b','1da3a6ba',0x23f3e9e4],
 ['612f1dd0','c1630493',0x35f1c7a7],['612f1dd3','9157fc82',0x35f1c7a4],['612f1dd2','760aa0d5',0x35f1c7a5],
 ['72508af3','11406f22',0x87aa975e,0x179b6037,1050869128,2028051346],
 ['72508af0','748daf33',0x87aa975d,0x179b6037,1050869131,2028051345],
 ['72508af1','0dda7568',0x87aa975c,0x179b6037,1050869130,2028051344],
];
const operation=(row,resource,input,output)=>row?.resource===resource&&row.input===input&&row.output===output;
function program(rule,context){
 const family=families.find(row=>row[0]===rule?.id||row[1]===rule?.id),r=rule?.raw,primary=family?.[0]===rule?.id,tourist=family?.length===6;
 const carried=tourist?family[2]:0xa9ecede4,global=tourist?family[3]:0x9c124fc1,testCount=tourist?2:1;
 if(!family||!Array.isArray(r)||r.length!==36||!r.every(uint)||r[0]!==parseInt(rule.id,16)||r[1]!==0x02800000||r[12]||r[13]!==0xffffffff||r[14]||r[15]!==1||r[16]!==1||r[17]||r[18]||r[19]||r[21]||r[22]!==Number(primary)||r[23]!==parseInt(primary?family[1]:'00000000',16)||r[25]||r.slice(26,31).some(Boolean)||r[32]!==testCount||r[33]!==testCount+2||r[34]!==family[2]||r[35]!==0x54abdf8c||
    rule.transportId!==family[2]||rule.handlerId!==0x54abdf8c||rule.minApply!==1||rule.maxApply!==1||rule.fromBinCount||rule.fromBinOperations?.length||rule.localControl||rule.controlTailWords?.some(Boolean)||rule.propertyOperations?.length||rule.successEvents?.length||rule.failureEvents?.length||
    rule.scopes?.local?.length!==1||!operation(rule.scopes.local[0],0xa7f15ae3,primary?0:1,primary?-1:-2)||rule.scopes.nearby?.length!==1||!operation(rule.scopes.nearby[0],carried,0,1)||rule.scopes.map?.length||rule.scopes.global?.length!==1||!operation(rule.scopes.global[0],global,1,0)||
    rule.agentTests?.length!==testCount||rule.agentTests.some((test,index)=>test.typeId!==rule.transports?.[index]?.sink||test.rangeBits?.[0]!==0||test.rangeBits?.[1]!==0x7f7ffffe)||rule.transports?.length!==testCount+2||rule.transports[testCount].sink!==(primary?0x2eda5652:0xf9076375)||rule.transports[testCount+1].sink!==0x9584ae26||rule.transports.some(row=>row.life?.length!==2||row.life.some(n=>n!==-1))||
    tourist&&(rule.transports[0].sink!==family[4]||rule.transports[1].sink!==family[5]))
  throw Error('Unsupported original immigration departure program');
 if(!context||typeof context.local?.get!=='function'||typeof context.global?.get!=='function'||context.local===context.global||'agent'in context)throw Error('Original independent immigration Unit/global inventories required');
 return rule;
}
const binRule=(rule,scope,minApply=0,maxApply=0)=>({id:rule.id,operations:rule.scopes[scope],minApply,maxApply,fromBinCount:0});
function eligibility(rule,context,definitions,canReach){
 if(typeof canReach!=='function')throw Error('Original immigration reachability consumer required');
 const prototype=createTransactionInventory(definitions,rule.transportId);
 for(const [scope,bins]of [['local',context.local],['global',context.global],['nearby',prototype.bins]]){
  const result=countBinRule(binRule(rule,scope),bins);if(!result.count)return{count:0,reason:result.reason,scope};
 }
 const reachable=canReach(rule,context);if(typeof reachable!=='boolean')throw Error('Original immigration reachability result required');
 return reachable?{count:1,reason:'ready'}:{count:0,reason:'agent-tests'};
}
export function countImmigrationDeparture(source,context,{definitions,canReach}={}){const rule=program(source,context);return eligibility(rule,context,definitions,canReach);}

// Complete combined02800000 action in006201e0/0061e6f0 for the eighteen
// actual BB973EE1 residential immigration roots/fallbacks. Unlike the worker
// forceNew branch, this creates ONE declared transaction before resource writes,
// requests completion of an existing bound transaction, then loads/sends the
// new bound record. The same actual Unit/global bins own every resource write.
// Construction/creation, the native reachability implementation, actor/route
// ownership and following success/failure programs remain explicit consumers.
export function runImmigrationDeparture(source,context,services){
 const rule=program(source,context);
 if(!services||['boundTransaction','setBoundTransaction','createTransaction','requestCompletion','sendTransaction','canReach'].some(name=>typeof services[name]!=='function'))throw Error('Original immigration transaction and reachability owners required');
 const bound=services.boundTransaction();if(bound!==null&&(!Number.isInteger(bound?.id)||bound.id<0||bound.id>0x7fffffff||typeof bound.bins?.get!=='function'))throw Error('Original bound immigration transaction required');
 const result=eligibility(rule,context,services.definitions,services.canReach),events=prepareUnitEvents(rule,!!result.count,result.count,context);
 if(!result.count){emitUnitEvents(events,rule,false,0,context);return{...result,ok:false,applied:0,transactions:[],changes:[],events,nextRule:rule.onFailRule,nextCount:rule.raw[22]};}
 if(bound!==null)services.requestCompletion(bound.id);
 const transaction=services.createTransaction(rule.transportId,rule);
 if(!Number.isInteger(transaction?.id)||transaction.id<0||transaction.id>0x7fffffff||transaction.entry!==rule.transportId||transaction.handler!==rule.handlerId||typeof transaction.bins?.get!=='function'||transaction.bins===context.local||transaction.bins===context.global)throw Error('Original declared immigration transaction allocation required');
 services.setBoundTransaction(transaction);
 const changes=[];
 for(const [scope,bins]of [['local',context.local],['global',context.global],['nearby',transaction.bins]]){
  const write=runBinRule(binRule(rule,scope,1,1),bins);if(!write.ok)throw Error('Native immigration inventory changed after eligibility');
  changes.push(...write.changes.map(change=>({...change,scope:scope==='nearby'?'agent':scope})));
 }
 const transferred=services.sendTransaction(transaction.id,rule);if(typeof transferred!=='boolean')throw Error('Original immigration send result required');
 if(transferred)services.setBoundTransaction(null);
 emitUnitEvents(events,rule,true,1,context);
 return{ok:true,applied:1,transactions:[transaction],transferred,changes,events,nextRule:rule.onSuccessRule,nextCount:rule.raw[18]};
}
