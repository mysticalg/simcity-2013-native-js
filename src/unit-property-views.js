const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const validKey=key=>Array.isArray(key)&&key.length===3&&key.every(uint);
function validSet(set){
 if(!set||!uint(set.instance)||!uint(set.group)||!set.properties||typeof set.properties!=='object')throw Error('Original Unit state property set required');
 for(const key of ['0ca5cf4a','0ca5cf4b'])if(Object.hasOwn(set.properties,key)&&(!Array.isArray(set.properties[key])||set.properties[key].some(row=>!validKey(row))))throw Error('Invalid original Unit state property-view table');
 return set;
}

// Whole native 005cbfa0: optional group replacement, one-based indexed or
// named view lookup, then original base-set fallback when lookup is absent.
// Property sets are selected, never merged with an invented overlay.
export function resolveNativeUnitPropertyView(base,alternateGroup,selector,lookup){
 validSet(base);if(!uint(alternateGroup)||!uint(selector)||typeof lookup!=='function')throw Error('Original property-view selector and lookup required');
 const get=(instance,group)=>{const found=lookup(instance,group);return found===null?null:validSet(found);};
 if(alternateGroup&&alternateGroup!==base.group)base=get(base.instance,alternateGroup)??base;
 if(!selector)return base;
 let instance=selector,group=0;
 const keys=base.properties['0ca5cf4a'];
 if(keys){
  let index=selector<=keys.length?selector-1:-1;
  if(index<0){const aliases=base.properties['0ca5cf4b'];index=aliases?aliases.findIndex(row=>row[0]===selector):-1;}
  if(index>=0&&index<keys.length){instance=keys[index][0];group=keys[index][2];}
 }
 if(instance)return get(instance,group||base.group)??base;
 return base;
}

export function prepareUnitPropertyView(rule,context){
 const selector=rule.raw?.[30];if(!selector)return null;
 const owner=context.unitPropertyView;
 if(!owner||!uint(owner.selector)||!uint(owner.alternateGroup)||typeof owner.lookup!=='function')throw Error('Unsupported native Unit property-view owner');
 if(owner.selector===selector)return {owner,selector,changed:false};
 if(typeof context.onPropertyViewChanged!=='function')throw Error('Unsupported native Unit property-view state-change receiver');
 const properties=resolveNativeUnitPropertyView(owner.base,owner.alternateGroup,selector,owner.lookup);
 return {owner,selector,properties,changed:true};
}

export function applyUnitPropertyView(prepared,context){
 if(!prepared?.changed)return;
 prepared.owner.selector=prepared.selector;prepared.owner.current=prepared.properties;
 // 0061d410 owns the original observer phases and queued state-change slot
 // after the selector changes. Its actual receiver remains caller-owned.
 context.onPropertyViewChanged(prepared.properties,prepared.selector);
}
