import {nativeConstructCarActor} from './car-actor-state.js';
// 00728e30 get-or-create. Existing actors retain their identity and state;
// missing actors run the real constructor before insertion. JS owns the map
// and allocation/copy, while unwritten native storage and mutable constructor
// globals are explicit inputs. This is distinct from 00723560's pure lookup.
export function nativeGetOrCreateCarActor(state,id,providers){
 if(!(state?.actors instanceof Map)||!Number.isInteger(id)||id<0||id>0x7fffffff)throw Error('Original car actor map and transaction ID required');
 if(state.actors.has(id))return state.actors.get(id);
 if(state.actors.size>=100000||typeof providers?.allocateActorStorage!=='function')throw Error('Original bounded car allocation owner required');
 const storage=providers.allocateActorStorage(id),actor=nativeConstructCarActor(storage,providers.constructorDefaults);
 state.actors.set(id,actor);return actor;
}
