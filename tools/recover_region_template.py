"""Recover a named original region from installed bootstrap and locale records."""
from pathlib import Path
import argparse,gzip,hashlib,json,math,re
from dbpf import Package
from properties import props
from bootstrap import read_state
from recover_region import recover

def extract(root,template,output):
    ep=Package(root/'SimCityData/SimCityDataEP1.package');game=Package(root/'SimCityData/SimCity_Game.package');locale=Package(root/'SimCityData/Locale/en-us/Data.package')
    found=[]
    for key in ep.index:
        if key[:2]!=(0xb1b104,0x95f4aef0):continue
        raw=ep.get(key);value=props(raw);ref=value.get('f240a8ca')
        if not ref or '46066280' not in value:continue
        mk=(ref[1],ref[2],ref[0]);metadata_raw=ep.get(mk);metadata=json.loads(metadata_raw.decode('utf-8-sig'))
        if metadata['name']==template:found.append((key,raw,value,mk,metadata_raw,metadata))
    if len(found)!=1:raise ValueError('Expected one original region binding')
    key,raw,binding,mk,metadata_raw,metadata=found[0]
    h=0x811c9dc5
    for b in b'automatedregiontemplates':h=((h*0x01000193)&0xffffffff)^b
    lk=next(k for k in locale.index if k[0]==0xa98eaf0 and k[2]==h);locale_raw=locale.get(lk);strings=json.loads(locale_raw.decode('utf-8-sig'))
    sk=next(k for k in game.index if k[0]==0x67771f5c and b'CapeTrinity:{Enabled:' in game.get(k));script_raw=game.get(sk);script=script_raw.decode('utf-8')
    start=script.index(template+':{Enabled:')+len(template)+1;depth=0;quote=None;escape=False;end=None
    for i in range(start,len(script)):
        c=script[i]
        if quote:
            if escape:escape=False
            elif c=='\\':escape=True
            elif c==quote:quote=None
        elif c in ['"',"'"]:quote=c
        elif c=='{':depth+=1
        elif c=='}':
            depth-=1
            if depth==0:end=i+1;break
    if end is None:raise ValueError('Unclosed original region registry entry')
    entry=script[start:end];name_key=re.search(r'regionName:"AutomatedRegionTemplates.json!0x([a-f0-9]+)"',entry)[1];name=strings['0x'+name_key]
    names={int(uid):strings['0x'+ref] for uid,ref in re.findall(r'(\d+):\{cityName:"AutomatedRegionTemplates.json!0x([a-f0-9]+)"',entry)}
    states={uid:read_state(gzip.decompress(ep.get((ref[1],ref[2],ref[0])))) for uid,ref in zip(binding['46066281'],binding['46066280'])}
    sites={int(site['uid']):(names[int(site['uid'])],[site['x'],site['y']],states[int(site['uid'])]['environment']) for site in metadata['map']['cities']}
    if set(states)!={0,*sites}:raise ValueError('Bootstrap/site identities do not match metadata')
    xs=[v[1][0] for v in sites.values()];ys=[v[1][1] for v in sites.values()];span=max(8192,math.ceil((max(max(xs)-min(xs),max(ys)-min(ys))+6144)/4096)*4096)
    origin=[math.floor(((min(axis)+max(axis))/2-span/2)/8)*8 for axis in [xs,ys]]
    receipt=lambda p,k,b:dict(package=p,tgi=[f'{n:08x}' for n in k],sha256=hashlib.sha256(b).hexdigest())
    config=dict(id=re.sub('[^a-z0-9]+','-',name.lower()).strip('-'),name=name,template=template,sites=sites,environment=states[0]['environment'],bindingKey=key,origin=origin,span=span,sharedMaterials=template!="CapeTrinity",sourceSelection=dict(binding=receipt(ep.path.name,key,raw),metadata=receipt(ep.path.name,mk,metadata_raw),registry=receipt(game.path.name,sk,script_raw),locale=receipt(locale.path.name,lk,locale_raw)))
    return recover(root,output,config)

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--template',required=True);ap.add_argument('--output',type=Path,required=True);a=ap.parse_args();r=extract(a.game_root,a.template,a.output);print(json.dumps({'name':r['name'],'sites':[(s['uid'],s['name']) for s in r['sites']],'terrain':r['terrain']}))
