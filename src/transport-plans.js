// Native transport-type candidate ordering, before any route/agent allocation.
// This does not pick the nearest unit or execute the departure resource rule.
const identity=n=>Number.isInteger(n)&&n>0&&n<=0xffffffff;
export function transportDestinationGroups(rule){
 if(!Array.isArray(rule?.raw)||rule.raw.length!==36||!Array.isArray(rule.transports)||rule.raw[33]!==rule.transports.length||rule.transports.length>4096)
  throw Error('Missing or invalid original transport candidate table');
 const groups=[];
 for(const [index,row]of rule.transports.entries()){
  if(!identity(row.sink)||!Array.isArray(row.life)||row.life.length!==2||!row.life.every(Number.isFinite))throw Error('Invalid native transport candidate');
  const alternative=row.life[0]<0;
  if(alternative?(row.life[0]!==-1||row.life[1]!==-1):(row.life[1]<row.life[0]))throw Error('Unsupported native transport lifetime');
  if(!index||!alternative)groups.push({start:index,life:[...row.life],candidates:[]});
  groups.at(-1).candidates.push({index,sink:row.sink,life:[...row.life]});
 }
 return groups;
}

// CanDeliverTransaction's capacity gate considers the declared sink-type pools.
// A zero/absent pool in an explicit Map is known unavailable. An omitted map
// is unresolved state and cannot grant permission. No capacity is reserved here.
export function transportDepartureAdmission(rule,pathPools){
 const groups=transportDestinationGroups(rule);
 if(!(pathPools instanceof Map))throw Error('Missing explicit native transport path pools');
 const candidates=groups.flatMap(group=>group.candidates).map(row=>{
  const pool=pathPools.get(row.sink);
  if(pool===undefined)return {...row,capacity:0};
  if(!pool||!Number.isInteger(pool.totalSinkCapacity)||pool.totalSinkCapacity<0||pool.totalSinkCapacity>0x7fffffff)
   throw Error('Invalid native transport pool capacity');
  return {...row,capacity:pool.totalSinkCapacity};
 });
 return {allowed:candidates.some(row=>row.capacity>0),groups,candidates};
}
