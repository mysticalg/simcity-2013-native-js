"""Recover the original home-intake return-car appearance family."""
import argparse
from pathlib import Path
from recover_immigration_car_assets import recover
p=argparse.ArgumentParser(description=__doc__)
for name in ['game-root','output','rdata','receipt']:p.add_argument('--'+name,type=Path,required=True)
a=p.parse_args()
recover(a.game_root,a.output,a.rdata,a.receipt,entries=[0x3271b8c8,0x3271b8c9,0x3271b8ca],include_carried=False)
print('Recovered the three source-verified original home-intake return-car aliases')
