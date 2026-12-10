// Native city checkpoints can exceed localStorage's small per-origin limit.
// IndexedDB keeps each checkpoint atomic. A warmed in-memory view preserves the
// existing synchronous revision/journal API; writes commit in creation order.
// This is browser-only storage and never changes cloud save/sync intervals.
export async function openCityRecoveryStorage({fallback,scope='',indexedDB=globalThis.indexedDB}={}){
 if(!indexedDB)throw Error('Larger city recovery storage is unavailable');
 const db=await new Promise((resolve,reject)=>{
  let abandoned=false;
  const request=indexedDB.open('simcity-native-city-recovery',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('records');
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>{abandoned=true;reject(Error('City recovery storage is waiting for another tab'));};
  request.onsuccess=()=>{if(abandoned)request.result.close();else resolve(request.result);};
 });
 const values=new Map();
 try{
  await new Promise((resolve,reject)=>{
   const transaction=db.transaction('records','readonly');
   const range=scope?IDBKeyRange.bound(scope,scope+'\uffff'):null;
   const request=transaction.objectStore('records').openCursor(range);
   request.onsuccess=()=>{const cursor=request.result;if(cursor){values.set(cursor.key,cursor.value);cursor.continue();}};
   transaction.oncomplete=resolve;transaction.onabort=()=>reject(transaction.error??Error('City recovery could not be read'));
  });
 }catch(error){db.close();throw error;}
 return new CityRecoveryStorage(db,values,fallback);
}

class CityRecoveryStorage extends EventTarget{
 constructor(db,values,fallback){super();this.db=db;this.values=values;this.fallback=fallback;this.pending=new Set();this.lastError=null;db.onversionchange=()=>{db.close();this.failed(Error('City recovery storage changed in another tab'));};}
 getItem(key){return this.values.has(key)?this.values.get(key):this.fallback?.getItem(key)??null;}
 failed(error){this.lastError=error;this.dispatchEvent(new CustomEvent('error',{detail:{message:error.message}}));}
 setItem(key,value){this.write(String(key),String(value));}
 // A tombstone prevents an older localStorage checkpoint resurfacing after a
 // reset/removal. Existing localStorage data is retained as a migration source.
 removeItem(key){this.write(String(key),null);}
 write(key,value){
  let transaction;
  try{
   transaction=this.db.transaction('records','readwrite',{durability:'strict'});
   transaction.objectStore('records').put(value,key);
  }catch(error){transaction?.abort();this.failed(error);throw error;}
  this.values.set(key,value);
  const completion=new Promise((resolve,reject)=>{
   transaction.oncomplete=resolve;
   transaction.onabort=()=>reject(transaction.error??Error('City recovery could not be stored'));
  });
  this.pending.add(completion);
  completion.then(()=>this.pending.delete(completion),error=>{this.pending.delete(completion);this.failed(error);});
  // Queue the commit immediately, including recovery written on pagehide.
  transaction.commit?.();
 }
 async flush(){await Promise.all([...this.pending]);if(this.lastError)throw this.lastError;}
 async close(){await this.flush();this.db.close();}
}
