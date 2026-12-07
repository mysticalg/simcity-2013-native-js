const FIELD=0x0addb13f,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
function read(properties){
 if(properties===null)return null;if(typeof properties?.get!=='function')throw Error('Original transport delivery property container required');
 const property=properties.get(FIELD);if(property===null)return null;if(!Number.isInteger(property?.type))throw Error('Original transport property type required');if(property.type!==1)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original transport Boolean storage flags required');let value=property.flags&0x30?property.value?.[0]:property.value;if(typeof value==='boolean')value=Number(value);if(!byte(value))throw Error('Original inventory delivery byte required');return value;
}
// Complete 00623a1d..00623a9a property-selection block: primary type1, lazy
// fallback type1, otherwise native zero. A present byte is not normalized.
export function nativeTransportInventoryDeliveryByte(primary,getFallback){
 const value=read(primary);if(value!==null)return value;if(typeof getFallback!=='function')throw Error('Original fallback transport properties required');return read(getFallback())??0;
}
export function nativeTransportDeliveryProperties(source,entry,side){
 if(source?.format!==1||source.field!=='0addb13f'||!['simulation','visual'].includes(side)||!Object.hasOwn(source.entries??{},entry))throw Error('Original recovered transport delivery entry required');
 const row=source.entries[entry][side];if(row===null)return null;if(!row||!Object.hasOwn(row,'property'))throw Error('Original recovered transport property state required');
 return {get(key){if(key!==FIELD)throw Error('Transport delivery property was not recovered');return row.property;}};
}
