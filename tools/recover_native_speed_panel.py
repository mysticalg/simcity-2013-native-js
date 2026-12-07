"""Recover the installed SpeedPanel layout, art and controller identities read-only."""
import argparse, hashlib, json, sqlite3
from pathlib import Path
from dbpf import Package

def recover(root,assets):
    packs=[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_App.package','SimCity_Graphics.package']]
    owners={key:p for p in reversed(packs)for key in p.index}
    source={};images=[]
    def label(key):return ':'.join(f'{n:08x}'for n in key)
    def read(key):
        pack=owners[key];raw=pack.get(key)
        source[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
        return raw
    layout_key=(0x67771f5c,0x0b074e5a,0x154b8b98);layout=json.loads(read(layout_key))
    controller_key=(0x67771f5c,0x40464200,0x7ccc548c);controller=read(controller_key).decode('utf-8')
    start=controller.index('simcity.SpeedUI={};');end=controller.index('simcity.CursorAttachment={};',start)
    fragment=controller[start:end]
    for evidence in ['kBtnIDPause=158154341','kBtnIDTurtleSpeed=158154345','kBtnIDRabbitSpeed=158154349','kBtnIDCheetahSpeed=158154352','a=this.GetNextSpeed(a)','["unpause"]','e.SetVisibility(!1)']:
        if evidence not in fragment:raise ValueError('Unsupported native speed-controller revision: '+evidence)
    registry=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite')
    folder=assets/'ui/native-hud';folder.mkdir(parents=True,exist_ok=True)
    def image(path):
        if path is None:return None
        name=Path(path).stem
        identities={row[0]&0xffffffff for row in registry.execute('select id from Instances where lower(name)=?',(name.lower(),))}
        if len(identities)!=1:raise ValueError('Ambiguous native speed image '+path)
        identity=next(iter(identities));key=(0x2f7d0004,0,identity);raw=read(key)
        if raw[:8]!=b'\x89PNG\r\n\x1a\n':raise ValueError('Unsupported speed image '+path)
        file='ui/native-hud/'+name+'.png';(assets/file).write_bytes(raw)
        images.append(dict(file=file,tgi=label(key),sha256=hashlib.sha256(raw).hexdigest()))
        return file
    buttons={}
    for node in layout['children']:
        if node['type']!='cButton'or node.get('enabled')is False:continue
        identity=node['controlID'];children=node.get('children',[])
        if not children or children[0].get('drawable',{}).get('type')!=2:raise ValueError('Unsupported native speed icon')
        geometry=lambda n:{field:n[field]for field in ['left','top','width','height']}
        buttons[identity]=dict(id=identity,**geometry(node),images=[image(path)for path in node['drawable']['images']],icons=[dict(**geometry(child),file=image(child['drawable']['images'][0]))for child in children])
    pause=buttons[158154341];speeds=[buttons[identity]for identity in [158154345,158154349,158154352]]
    result=dict(format=1,layout=label(layout_key),controller=label(controller_key),controllerFragmentSha256=hashlib.sha256(fragment.encode()).hexdigest(),pause=pause,speeds=speeds,
                behavior=dict(pauseCommand='setspeed',resumeCommand='unpause',speedCycle=[182362527,182362531,182362534],pauseIdentity=182362487),
                limitations=['Native speed control artwork, positions, state images and cycling/pause interaction. The browser clock rates retain the existing save/server speed values.','The complete original HUD and pause ring are separate; no modal pause ring or unavailable panels are fabricated.'])
    (folder/'catalog.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    receipt=dict(**result,sources=source,images=list({row['file']:row for row in images}.values()))
    (folder/'source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n')
    return receipt

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');a=p.parse_args()
    result=recover(a.game_root,a.assets);print('Recovered native speed panel with',len(result['images']),'original images')
