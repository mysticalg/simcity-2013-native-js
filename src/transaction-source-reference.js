const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
//005EB130 native CreateTransaction, exact005EB1D8..005EB1EF stores.
//Creation writes the SAME resolved Unit pair into origin8 and current10.
//Later forwarding may change reference10 while leaving the origin intact.
export function nativeInitializeTransactionReference(transaction,reference){
 if(!transaction||!signed(reference?.slot)||!word(reference.stamp))throw Error('Original transaction and resolved Unit reference required');
 transaction.sourceUnit=reference.slot;transaction.sourceStamp=reference.stamp;transaction.reference10=[reference.slot,reference.stamp];return transaction;
}
