"""Verify bundled UI clip identities through original typed Wwise object paths."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from wwise_bank import WwiseCatalog

def recover(root,assets):
    package=Package(root/'SimCityData/SimCity_Audio_Banks.package')
    catalog=WwiseCatalog((key,package.get(key)) for key in package.index)
    existing=json.loads((assets/'audio/provenance.json').read_text(encoding='utf-8'));clips={}
    for name,previous in existing.items():
        path=catalog.direct_clip(previous['event']);key,media=catalog.media(path['media'])
        if path['media']!=previous['media'] or len(media)!=previous['sourceBytes']:
            raise ValueError('Original UI sound source changed: '+name)
        nodes={}
        for identity in [path['event'],path['action'],path['sound'],*[row['id'] for row in path['otherActions']]]:
            bank,node=catalog.objects.rows[identity][0]
            nodes[str(identity)]=dict(bank=list(bank),offset=node['offset'],bytes=node['bytes'],sha256=node['sha256'],type=node['type'])
        clips[name]=dict(**path,mediaBank=list(key),mediaBytes=len(media),mediaSha256=hashlib.sha256(media).hexdigest(),nodes=nodes,
                         bundledOggSha256=hashlib.sha256((assets/'audio'/f'{name}.ogg').read_bytes()).hexdigest())
    result=dict(format=1,package=package.path.name,packageSha256=hashlib.sha256(package.path.read_bytes()).hexdigest(),bankVersion=65,clips=clips,
                limitations=['Direct embedded Vorbis clip paths only; not a complete Wwise event interpreter.',
                             'Action properties, delays, envelopes and non-play actions are preserved as source nodes, not reproduced.',
                             'Output Ogg hashes identify bundled files; this check does not compare decoded waveforms.',
                             'Bulldozer event slots are not assigned guessed gameplay meanings.'])
    (assets/'audio/source-paths.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path)
    parser.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');args=parser.parse_args()
    result=recover(args.game_root,args.assets);print('Verified original typed audio paths:',len(result['clips']))
