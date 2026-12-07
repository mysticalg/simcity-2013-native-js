"""Recover original render configuration, agent scale curves and car transform props."""
import argparse,hashlib,json,math,struct
from pathlib import Path
from dbpf import Package
from properties import props
CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
FIELDS=['0f1cc800','0f1cc801','0f3aef6a','0f32361c','0f1cc802','0f1cc803']
EXE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
RUNTIME={'vehicleSceneZeroReference':('00fe5ce8',3),'vehicleSceneNullRotation':('00e01068',9),'vehicleSceneInitialPosition':('00ff0194',3),'vehicleSceneInitialRotation':('00e0b758',9),'appearanceInitialPosition':('00fe78e0',3),'appearanceInitialRotation':('00e033fc',9),'vehicleHeightScaleMultiplier':('00e098ec',1),'pedestrianIdleSpeedSquaredThreshold':('00e03560',1)}
def recover(game_root,receipt,rdata,runtime_receipt,output,runtime_js):
 code=Path(json.loads(receipt.read_text())['dump']).read_bytes();data=rdata.read_bytes()
 if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original code/read-only data')
 one=struct.unpack_from('<f',data,0xd84cdc-0xcee000)[0]
 if one!=1:raise ValueError('Captured native constructor scalar changed')
 captured_bytes=runtime_receipt.read_bytes();captured=json.loads(captured_bytes)
 if captured.get('sourceExecutableSha256')!=EXE or captured.get('validatedLayoutCodeSha256')!=CODE:raise ValueError('Unsupported targeted runtime source')
 runtime_values={};runtime_fields={}
 for name,(address,count)in RUNTIME.items():
  row=captured['constants'][name];raw=bytes.fromhex(row['bytes'])
  if row['sourceAddress']!=address or len(raw)!=count*4:raise ValueError('Targeted runtime source bounds differ')
  values=list(struct.unpack('<'+'f'*count,raw))
  if not all(math.isfinite(n)for n in values):raise ValueError('Targeted runtime field is nonfinite')
  runtime_values[name]=values[0]if count==1 else values;runtime_fields[name]={'address':address,'bytes':raw.hex()}
 runtime={'sourceReceiptSha256':hashlib.sha256(captured_bytes).hexdigest(),'sourceExecutableSha256':EXE,'sourceCodeSha256':CODE,'capturedUTC':captured['capturedUTC'],'fields':runtime_fields,'values':runtime_values,'scope':'Eight named original module fields,152bytes,read-only. No heap,stacks,sections or process writes.'}
 packs=[Package(game_root/'SimCityData'/name)for name in['SimCity_App.package','SimCity_Graphics.package','SimCity_Game.package','SimCityDataEP1.package']];sources={}
 def load(key):
  owner=next(pack for pack in reversed(packs)if key in pack.index);raw=owner.get(key);sources[':'.join(f'{n:08x}'for n in key)]={'package':owner.path.name,'sourceSha256':hashlib.sha256(raw).hexdigest()};return props(raw,metadata=True)
 def flat(key,seen=()):
  if key in seen:raise ValueError('Cyclic original render definition')
  values=load(key);parent=values.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {};return{**base,**values}
 def number(properties,key,array=False):
  row=properties[key];value=row['value']
  if row['type']!=13 or(array and not isinstance(value,list))or(not array and not isinstance(value,(float,int))):raise ValueError('Original render field is not Float'+key)
  if not all(math.isfinite(n)for n in(value if array else[value])):raise ValueError('Nonfinite original render property')
  return value
 defaults=load((0xb1b104,0,0x08ea246b));profiles={}
 for group in[0x40470101,0x40470102,0x40470103]:
  values=load((0xb1b104,group,0x0ee02eba));profiles[f'{group:08x}']={'lodBase':number(values,'00000027'),'visibilityScale':number(values,'0ecc84c6')}
 height_key=(0xb1b104,0x40e0c800,0x622b9cd7);height=load(height_key);visual_key=(0xb1b104,0x40e1c600,0x66b91bdf);visual=flat(visual_key);ref=visual['0d8c29c3']['value'];appearance_key=(ref[1]or 0xb1b104,ref[2],ref[0]);appearance=flat(appearance_key)
 transform={key:appearance.get(key)for key in['00fba610','00fba611','00fba613']}
 result={'format':1,'sourceCodeSha256':CODE,'sourceReadOnlySha256':DATA,'lod':{'owner':'0068c1d0 -> 0067fac0 -> 00c14d50','lodBaseProperty':'00000027','visibilityScaleProperty':'0ecc84c6','default':{'lodBase':number(defaults,'00000027'),'visibilityScale':number(defaults,'0ecc84c6')},'viewInitialFactor':one,'viewInitialOwner':'004ed890 at004edab4','viewFactorGetter':'004dd260','viewFactorSetter':'004dd240','profiles':profiles,'profileUIBindingsVerified':False},'heightScale':{'propertyOwner':'00819530','updateOwner':'008192e0','coreBaseHeightOwner':'00819270','coreBaseHeightValue':'00fee618','multiplierAddress':'00e098ec','resource':':'.join(f'{n:08x}'for n in height_key),'properties':{key:number(height,key,True)for key in FIELDS},'outputs':['ordinaryImpostor','alternateImpostor','mesh']},'genericCarTransform':{'loader':'00780e00','appearance':':'.join(f'{n:08x}'for n in appearance_key),'properties':transform,'heightScaleEnabled':bool(visual['0f1cd1f5']['value'])if'0f1cd1f5'in visual else True,'heightScaleEnableProperty':'0f1cd1f5','heightScaleEnableDefaultOwner':'006807c0','initialPositionAddress':'00fe78e0','initialRotationAddress':'00e033fc'},'sources':sources,'limitations':['Runtime.data position/rotation defaults and camera-height multiplier must come from the bounded source-pinned constants receipt; no synthetic values are admitted here.','Original view LOD factor1 is its constructor value. Later native setter inputs require their actual owner.','Override group values are source-backed; no UI-setting-to-group mapping is inferred.','This catalogue creates no journeys, actors or pedestrian animation.']}
 result['runtime']=runtime;result['limitations'][0]='Named runtime fields are admitted from the exact source-pinned152-byte read-only receipt; no synthetic defaults are substituted.'
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
 lines=['// Exact targeted original runtime capture; see assets/traffic/render-inputs.json.', 'export const nativeVehicleRuntimeSource=Object.freeze('+json.dumps({key:runtime[key]for key in['sourceReceiptSha256','sourceExecutableSha256','sourceCodeSha256','capturedUTC']},separators=(',',':'))+');']
 for name,value in runtime_values.items():
  expression=json.dumps(value,separators=(',',':'));expression='Object.freeze('+expression+')'if isinstance(value,list)else expression;lines.append('export const '+name+'='+expression+';')
 runtime_js.parent.mkdir(parents=True,exist_ok=True);runtime_js.write_text('\n'.join(lines)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--runtime-receipt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/render-inputs.json');p.add_argument('--runtime-js',type=Path,default=Path(__file__).resolve().parents[1]/'src/vehicle-render-runtime.js');a=p.parse_args();recover(a.game_root,a.receipt,a.rdata,a.runtime_receipt,a.out,a.runtime_js);print('Recovered original render inputs and admitted8 targeted runtime fields')
