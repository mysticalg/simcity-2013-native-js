import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeTransactionReference} from '../src/transaction-source-reference.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transaction-source-reference.json',import.meta.url)));
test('creation origin/current Unit reference copies match16original005EB130 producer executions',()=>{
 assert.deepEqual(fixture.span,['005eb1d8','005eb1ef']);assert.equal(fixture.cases.length,16);
 for(const row of fixture.cases){const transaction={sourceUnit:row.before[2]|0,sourceStamp:row.before[3],reference10:[row.before[4]|0,row.before[5]]},reference={slot:row.slot,stamp:row.stamp};nativeInitializeTransactionReference(transaction,reference);const words=[...row.before];words[2]=transaction.sourceUnit>>>0;words[3]=transaction.sourceStamp;words[4]=transaction.reference10[0]>>>0;words[5]=transaction.reference10[1];assert.deepEqual(words,row.after);assert.notEqual(transaction.reference10,reference);}
});
