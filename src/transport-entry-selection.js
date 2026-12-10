const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
//005F43B0 equal range + complete005F5170 seeded choice. Multiplication is
//unsigned64, then shifted32. Even a single match advances the supplied seed.
export function nativeSelectTransportEntry(rows,identity,random){
 if(!Array.isArray(rows)||rows.length>100000||!word(identity)||!word(random?.word))throw Error('Actual sorted transport registry and source seed required');
 let previous=-1;for(const row of rows){if(!word(row?.identity)||row.identity<previous||!index(row.entry))throw Error('Original sorted entry-alias row required');previous=row.identity;}
 let first=0,last=rows.length;while(first<last){const mid=(first+last)>>>1;if(rows[mid].identity<identity)first=mid+1;else last=mid;}
 let upper=first,end=rows.length;while(upper<end){const mid=(upper+end)>>>1;if(rows[mid].identity<=identity)upper=mid+1;else end=mid;}
 const count=upper-first;if(!count)return -1;const offset=Number(BigInt(count)*BigInt(random.word)>>32n);random.word=Math.imul(random.word,0x278dde6d)>>>0;return rows[first+offset].entry;
}
//005FA2C5..005FA433 over explicitly registered source entry order. Actual
//resource→entry ordinal renaming is supplied by the existing owner, never
//inferred from a process address or an unknown game's registry order.
export function nativeTransportEntryRows(catalog,entryKeys){
 if(catalog?.role!=='original-transport-entry-aliases'||!Array.isArray(entryKeys)||new Set(entryKeys).size!==entryKeys.length)throw Error('Actual recovered aliases and registered entry order required');
 const rows=[],insert=(identity,entry)=>{let a=0,b=rows.length;while(a<b){const m=(a+b)>>>1;if(rows[m].identity<identity)a=m+1;else b=m;}rows.splice(a,0,{identity,entry});};
 for(let entry=0;entry<entryKeys.length;entry++){
  const source=catalog.entries[entryKeys[entry]];if(!word(source?.identity)||!Object.hasOwn(source,'aliases'))throw Error('Original registered transport alias declaration required');insert(source.identity,entry);
  const aliases=source.aliases;if(aliases===null||aliases.type!==32||!(aliases.flags&16))continue;
  if(!Array.isArray(aliases.value)||aliases.value.some(key=>!Array.isArray(key)||key.length!==3||!key.every(word)))throw Error('Original transport alias Key array required');for(const key of aliases.value)insert(key[0],entry);
 }
 return rows;
}

export function nativeTransportEntrySelector(catalog,entryKeys){
 const rows=nativeTransportEntryRows(catalog,entryKeys),registered=new Set(entryKeys);
 return(identity,random)=>{
  if(!word(identity))throw Error('Original transport identity required');
  for(const[key,source]of Object.entries(catalog.entries)){
   const aliases=source.aliases,match=source.identity===identity||aliases?.type===32&&(aliases.flags&16)&&aliases.value.some(value=>value[0]===identity);
   if(match&&!registered.has(key))throw Error('Requested transport alias includes an entry outside the registered handler subset: '+key);
  }
  return nativeSelectTransportEntry(rows,identity,random);
 };
}
