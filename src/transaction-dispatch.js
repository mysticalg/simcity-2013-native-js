import {transportDepartureAdmission}from './transport-plans.js';
const accepted=new WeakSet();
const inFlight=new WeakSet();
const identity=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;

// Fulfill a pure native sendTo action on an already-created transaction.
// A handler consumer must explicitly accept ownership. This does not schedule
// the station's earlier rules, attach a path, reserve a sink, move or deliver.
export function sendPreparedTransaction(rule,transaction,{sourceUnit,pathPools,handlers}={}){
 const r=rule?.raw;
 if(!Array.isArray(r)||r.length!==36||!r.every(identity)||r[1]!==0x00800000||
    r[0]!==parseInt(rule.id,16)||rule.transportId||r[34]||
    [4,6,8,10,12,14,17,32].some(i=>r[i])||r[13]!==0xffffffff||
    r[15]!==1||r[16]!==1||rule.minApply!==1||rule.maxApply!==1||
    rule.fromBinCount||rule.localControl||rule.propertyOperations?.length||
    !Array.isArray(rule.successEvents)||!Array.isArray(rule.failureEvents)||
    rule.successEvents.length||rule.failureEvents.length||r[21]||r[25]||
    r.slice(26,31).some(Boolean)||rule.agentTests?.length||
    !rule.scopes||['local','nearby','map','global'].some(scope=>!Array.isArray(rule.scopes[scope])||rule.scopes[scope].length)||
    rule.onSuccessRule!=='00000000'||rule.onFailRule!=='00000000'||r[19]||r[23]||
    rule.handlerId!==r[35]||!identity(rule.handlerId))
  throw Error('Unsupported native pure transaction send');
 if(!transaction||typeof transaction!=='object'||!identity(transaction.entry)||!transaction.entry||
    !identity(transaction.handler)||!transaction.handler||typeof transaction.bins?.get!=='function'||
    !identity(sourceUnit))throw Error('Missing prepared native transaction or source');
 if(accepted.has(transaction)||inFlight.has(transaction))throw Error('Native transaction ownership has already transferred or is transferring');
 const handler=rule.handlerId||transaction.handler;
 if(handler!==transaction.handler)throw Error('Native transaction handler conversion remains unsupported');
 if(!(handlers instanceof Map)||typeof handlers.get(handler)!=='function')throw Error('Missing registered native transport handler consumer');
 const admission=transportDepartureAdmission(rule,pathPools);
 if(!admission.allowed)return {accepted:false,reason:'no-destination-capacity',transaction};
 const groups=admission.groups.map(g=>Object.freeze({...g,life:Object.freeze(g.life),candidates:Object.freeze(g.candidates.map(c=>Object.freeze({...c,life:Object.freeze(c.life)})))}));
 const packet=Object.freeze({rule:rule.id,sourceUnit,handler,transaction,groups:Object.freeze(groups)});
 // Consumer contract: false rejects without side effects; true atomically takes
 // ownership. Exceptions do not claim a successful handoff.
 let result;
 inFlight.add(transaction);
 try{result=handlers.get(handler)(packet);}finally{inFlight.delete(transaction);}
 if(typeof result!=='boolean')throw Error('Native transport consumer must explicitly accept or reject');
 if(result)accepted.add(transaction);
 return {accepted:result,reason:result?'handler-accepted':'handler-rejected',transaction:result?null:transaction};
}
