"""Recover original residential construction vehicle appearances."""
import argparse,json
from pathlib import Path
from recover_immigration_car_assets import recover

p=argparse.ArgumentParser(description=__doc__)
for name in ['game-root','output','rdata','receipt']:p.add_argument('--'+name,type=Path,required=True)
a=p.parse_args();rows={}
for entry in [0x87aa975c,0x87aa975d,0x87aa975e]:
 folder=f'{entry:08x}'
 recover(a.game_root,a.output/folder,a.rdata,a.receipt,entries=[entry],include_carried=False)
 rows[folder]={'folder':folder,'catalog':'transport-catalog.json'}
(a.output/'catalog.json').write_text(json.dumps({'format':1,'entries':rows},separators=(',',':'))+'\n',encoding='utf8',newline='\n')
print('Recovered3 original construction appearances')
