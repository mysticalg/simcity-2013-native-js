import {nativeSceneVisualRandomWord} from './scene-visual-random.js';
const signed=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
const MAX=Math.fround(3.4028234663852886e38);

// Graphics observer virtual+88 =00689b00, invoked by005d4dd0 BEFORE
// transport-handler startup. In particular, this draw precedes destination
// initialization, and also occurs for registered non-car transactions.
// 006804a0's later sink effects notification is not this allocation event.
export function nativeObserveTransactionSceneStart(state,transaction,id,p){
 if(!(state?.rows instanceof Map)||!Number.isInteger(id)||id<0||id>0x7fffffff||!signed(transaction?.entryIndex)||!p||['appearanceForEntry','setAppearance','initializeVisualEvent','initializeSubobjects'].some(key=>typeof p[key]!=='function'))throw Error('Original transaction-scene observer ownership and consumers required');
 let row=state.rows.get(id);
 if(row===undefined){row={field0:null,field4:null,field8:null,fieldc:null,field10:null,field14:null,field18:null,field1c:null,field20:null,field24:null};state.rows.set(id,row);}
 if(!row||typeof row!=='object')throw Error('Original allocated transaction visual row required');
 row.field0=nativeSceneVisualRandomWord(state.random);
 row.field4=row.field8=row.fieldc=MAX; // Exact read-only00d247bc.
 row.field10=row.field14=row.field18=0;
 // The last three words are NOT initialized by689b00. Preserve existing
 // ownership or explicit unknown storage until their actual consumers write.
 if(transaction.entryIndex!==-1){const appearance=p.appearanceForEntry(transaction.entryIndex);if(!signed(appearance))throw Error('Original scene entry appearance index required');p.setAppearance(id,appearance);}
 p.initializeVisualEvent(id,0x0bec869b);
 p.initializeSubobjects(transaction.entryIndex,id);
 return row;
}
