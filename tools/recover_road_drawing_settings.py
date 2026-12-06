"""Read selected road drawing configuration with exact package inheritance."""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package
from properties import props

def recover(root, output):
    packs=[Package(root/'SimCityData'/name) for name in ['SimCity_Game.package','SimCity_App.package']]
    sources={};cache={}
    def flat(key,seen=()):
        if key in seen:raise ValueError('Cyclic drawing property parent')
        if key in cache:return cache[key]
        pack=next((p for p in packs if key in p.index),None)
        if pack is None:raise ValueError('Missing drawing property '+str(key))
        raw=pack.get(key);values=props(raw);parent=values.get('00b2cccb');base={}
        if parent:base=flat((parent[1] or key[0],parent[2] or key[1],parent[0]),seen+(key,))
        sources[':'.join(f'{n:08x}' for n in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**values};return cache[key]
    menus=json.loads((output.parent/'tool-menus.json').read_text())['menus'];paths={}
    fields=dict(inputTolerance='0ddee953',outputTolerance='0ec5f200',iterations='0ec5bbcb',ratio='0ec5c547',relaxation='0ec5baf1')
    for menu in menus:
        path=menu['pathEntry'];visual=flat((0xb1b104,0x40e1c400,int(path,16)))
        values=flat(tuple(int(n,16) for n in menu['source']['tgi'].split(':')))
        fit={name:visual[prop] for name,prop in fields.items()}
        paths[path]=dict(freeform=fit,circle=dict(minimumExtent=values['0f0814f9'],minimumAspectRatio=values['0f080f24']))
    result=dict(format=1,paths=paths)
    output.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8', newline='\n')
    output.with_name('drawing-source.json').write_text(json.dumps(dict(**result,fields=fields,sources=sources,scope='Selected road visual-path fitter properties and menu loop limits, inherited from original installed assets. No input, terrain grading or native world-query behavior is implied.'),indent=2)+'\n',encoding='utf-8', newline='\n')
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads/drawing-runtime.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['paths']),'road drawing configurations')
