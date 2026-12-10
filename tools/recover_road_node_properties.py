"""Recover effective original road junction-compatibility Keys with ancestry."""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0ea241ea','0ee6d463','0f9b2e0f','0bd81a2d','0bd81a2f','0bd81a31']
CONFIGURATION_FIELDS=['0d96972a','0d969733','0e27baa6','0d48b8c3','0d48d2ea','0d48b8da','0e27bd82','0e27bd86']


def recover(game,catalog,output):
    logical=json.loads(catalog.read_text(encoding='utf-8'))
    latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda path:int(path.stem.rsplit('_',1)[1]))
    packages=[Package(latest),*[Package(game/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]]
    cache={}
    sources={}
    def flatten(key,seen=()):
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic original road node property ancestry')
        owner=next((package for package in packages if key in package.index),None)
        if owner is None:raise ValueError('Missing original road node property container '+str(key))
        raw=owner.get(key)
        values=props(raw,metadata=True)
        parent=values.get('00b2cccb',{}).get('value')
        inherited=flatten((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{}
        sources[':'.join(f'{word:08x}'for word in key)]={'package':owner.path.name,'sha256':hashlib.sha256(raw).hexdigest()}
        cache[key]={**inherited,**values}
        return cache[key]
    definitions={}
    profiles={}
    bindings={}
    for resource in logical['definitions']:
        key=tuple(int(word,16)for word in resource.split(':'))
        visual=(key[0],0x40e1c400,key[2])
        selected=visual if any(visual in package.index for package in packages)else key
        values=flatten(selected)
        identity=f'{key[2]:08x}'
        definitions[identity]={field:values[field]for field in FIELDS if field in values}
        logical_values=flatten(key)
        profiles[identity]={field:logical_values[field]for field in ['0bd81a2d','0bd81a2f','0bd81a31']if field in logical_values}
        bindings[identity]={'container':':'.join(f'{word:08x}'for word in selected),'logicalFallback':selected==key}
    config=flatten((0xb1b104,0x40e0c800,0x622b9cd7))
    result={'format':1,'namespace':'40e1c400','fields':FIELDS,'definitions':definitions,'profileNamespace':'40e0c400','profiles':profiles,'unresolved':{},'bindings':bindings,'sources':sources,'sourceCatalogSha256':hashlib.sha256(catalog.read_bytes()).hexdigest(),'configuration':{'container':'00b1b104:40e0c800:622b9cd7','fields':CONFIGURATION_FIELDS,'properties':{field:config[field]for field in CONFIGURATION_FIELDS if field in config}}}
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',required=True,type=Path)
    parser.add_argument('--catalog',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/road-definition-properties.json')
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/road-node-properties.json')
    args=parser.parse_args()
    result=recover(args.game_root,args.catalog,args.output)
    print('Recovered',len(result['definitions']),'effective road node containers;',sum(row['logicalFallback']for row in result['bindings'].values()),'logical fallbacks')
