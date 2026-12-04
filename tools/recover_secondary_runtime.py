"""Build a compact visual attachment table from verified native declarations."""
import hashlib,json
from pathlib import Path

def recover(assets):
    source=(assets/'rules/secondary-units.json').read_bytes()
    definitions=json.loads(source)
    catalog=json.loads((assets/'catalog.json').read_text(encoding='utf-8'))
    rows={}
    for id,definition in definitions['assets'].items():
        if not definition['secondary']:continue
        children=[]
        for child in definition['secondary']:
            instance,kind,group=child['key']
            if kind not in [0,0xb1b104] or group not in [0,0x40e0c000]:
                raise ValueError('Unsupported secondary visual namespace')
            matches=[a for a in catalog if a['unitId']==f'{instance:08x}']
            if len(matches)!=1:raise ValueError('Unresolved secondary visual asset')
            children.append(dict(asset=matches[0]['id'],offset=child['offset'],angle=child['angle'],
                rotation=child['rotation'],chance=child['chance'],connected=child['connected']))
        rows[id]=children
    result=dict(format=1,sourceSha256=hashlib.sha256(source).hexdigest(),assets=rows)
    (assets/'rules/secondary-runtime.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    result=recover(Path(__file__).resolve().parents[1]/'assets')
    print('Recovered secondary visual assemblies:',len(result['assets']))
