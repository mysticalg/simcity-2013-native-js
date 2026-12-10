const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const pair=(value,label)=>{
 if(typeof value==='bigint'&&value>=0n&&value<=0xffffffffffffffffn)return[Number(value&0xffffffffn),Number(value>>32n)];
 if(Array.isArray(value)&&value.length===2&&value.every(word))return value;
 throw Error('Actual original '+label+' control words required');
};
function matches(input,mask,expected,label){
 if(!Array.isArray(mask)||!Array.isArray(expected)||mask.length!==2||expected.length!==2||!mask.every(word)||!expected.every(word))throw Error('Original control mask/value pair required');
 // With both masks zero, the source result is independent of the flags.
 if(mask.every(value=>value===0))return expected.every(value=>value===0);
 const flags=pair(input,label);
 return flags.every((value,index)=>((value&mask[index])>>>0)===expected[index]);
}

// Complete006201E0 early control predicate00620214..0062027A. It runs
// BEFORE counting resources, creating a prototype or attempting route tests.
// Setter masks belong to the later action body and are not applied here.
export function nativeUnitRuleControlEligible(rule,{localFlags,globalFlags}={}){
 if(!Array.isArray(rule?.raw)||rule.raw.length!==36||!rule.raw.every(word))throw Error('Original complete Unit rule required');
 if((rule.raw[13]|0)<0)return true;
 const control=rule.localControl,tail=rule.controlTailWords;
 if(!control||!Array.isArray(tail)||tail.length!==8||!tail.every(word))throw Error('Original Unit/global control declaration required');
 if(!matches(localFlags,control.testMask,control.testValue,'Unit'))return false;
 return matches(globalFlags,tail.slice(0,2),tail.slice(2,4),'global');
}
