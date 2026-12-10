const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const short=n=>Number.isInteger(n)&&n>=-32768&&n<=32767;
const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const asShort=n=>n<<16>>16;

// Logical initialized fields of the complete 00620d30 record constructor.
export function nativeUnitSinkBinding(){
 return{sinkIndex:-1,actionRuleIndex:-1,resourceIndex:-1,resourceBinIndex:-1,amountTests:[],binTests:[]};
}

// Complete binding-finalization loop00622787..00622930 inside006220e0.
// These are the definition's initialized bins, in their actual native order.
// The same indices become the Unit bins copied by00621d50.
export function nativeFinalizeUnitSinkBindings(bindings,bins,providers){
 if(!Array.isArray(bindings)||!Array.isArray(bins)||bins.some(bin=>!short(bin?.resourceIndex)||!signed(bin.capacity))||
  typeof providers?.sinkDefinition!=='function')throw Error('Original Unit definition bindings, indexed bins and sink registry required');
 for(const binding of bindings){
  if(!signed(binding?.sinkIndex)||!signed(binding.actionRuleIndex)||!short(binding.resourceIndex)||!short(binding.resourceBinIndex)||
   !Array.isArray(binding.amountTests)||!Array.isArray(binding.binTests))throw Error('Original initialized Unit sink binding required');
  const sink=providers.sinkDefinition(binding.sinkIndex);
  if(!sink||!signed(sink.raw2c)||!Array.isArray(sink.checks))throw Error('Original finalized sink checks required');
  const resource=binding.resourceIndex>=0?binding.resourceIndex:binding.sinkIndex>=0?sink.raw2c:-1;
  if(resource>=0)binding.resourceBinIndex=asShort(bins.findIndex(bin=>bin.resourceIndex===resource));
  binding.amountTests.length=0;binding.binTests.length=0;
  for(const check of sink.checks){
   if(!signed(check?.index)||!byte(check.flag0)||!byte(check.flag1))throw Error('Original sink reference/flag check required');
   const binIndex=bins.findIndex(bin=>bin.resourceIndex===check.index);
   if(check.flag1)binding.binTests.push({resourceIndex:asShort(check.index),binIndex:asShort(binIndex),invert:check.flag0});
   else if(binIndex>=0)binding.amountTests.push({binIndex,amount:check.flag0?bins[binIndex].capacity:0});
  }
 }
 return bindings;
}
