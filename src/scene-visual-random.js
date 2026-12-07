// 00689b00, scene vtable+88, initializes an existing/new visual row. Its
// field0 word is a full 64-bit LCG product shifted right16;67fda0 uses byte0
// as the vehicle palette coordinate. This advances the shared01037954 RNG,
// also used by destination initialization/car admission. It is consumed on
// visual-row creation, never per frame or on684980's appearance-only change.
// No seed, actor, model, frame or missing lifecycle event is generated here.
export function nativeSceneVisualRandomWord(random){
 if(!random||!Number.isInteger(random.word)||random.word<0||random.word>0xffffffff)throw Error('Original shared scene random state required');
 const product=BigInt(random.word)*0x41c64e6dn+0x3039n;
 random.word=Number(product&0xffffffffn);
 return Number((product>>16n)&0xffffffffn);
}
