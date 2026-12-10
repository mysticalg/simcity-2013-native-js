//Native vectors retain removed slots.72C660 reads the first word at the
//active end, so an Array containing only active records loses required data.
//Unwritten allocation is explicit browser zero backing, NOT an original
//heap constant. Legacy saves own no inactive slots; restored active bytes
//remain unchanged and newly allocated backing follows this host policy.
const owners=new WeakMap(),policy='browser-zero-queue-backing-v1';
const words=row=>Array.isArray(row)&&row.length===5&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff);
export function nativeCreateCarQueue(records=[],saved){
 if(!Array.isArray(records)||records.length>100000||!records.every(words))throw Error('Original active car queue required');
 if(saved!==undefined&&(saved?.policy!==policy||!Array.isArray(saved.tail)||saved.tail.length+records.length>100000||!saved.tail.every(words)))throw Error('Saved car queue backing differs');
 const backing=[...records,...(saved?.tail??[])].map(row=>row.slice()),active=backing.slice(0,records.length);
 const queue=new Proxy(active,{
  get(target,key,receiver){if(key==='pastEndWord')return backing[target.length]?.[0]??0;return Reflect.get(target,key,receiver);},
  set(target,key,value,receiver){
   if(typeof key==='string'&&/^(0|[1-9][0-9]*)$/.test(key)){
    const index=Number(key);if(index>=100000||!words(value))throw Error('Original five-word car queue slot required');
    if(backing[index]){for(let word=0;word<5;word++)backing[index][word]=value[word];}else backing[index]=value.slice();
    return Reflect.set(target,key,backing[index],receiver);
   }
   if(key==='length'&&(!Number.isInteger(value)||value<0||value>target.length))throw Error('Car queue length requires owned record writes');
   return Reflect.set(target,key,value,receiver);
  },
 });
 owners.set(queue,{backing});return queue;
}
export function nativeCarQueueBackingSnapshot(queue){
 const owner=owners.get(queue);if(!owner)throw Error('Original car queue allocation owner required');
 return{policy,tail:owner.backing.slice(queue.length).map(row=>row.slice())};
}
