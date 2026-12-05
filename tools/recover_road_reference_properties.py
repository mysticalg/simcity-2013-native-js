"""Recover only the fields consumed by the original 20-byte registry class."""
import argparse
from pathlib import Path
from recover_road_definition_properties import recover
FIELDS=['08ec6e64','08a16042','08e17ed7']
GROUPS=[0x40e0c100,0x40e1c100]
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/road-reference-properties.json');a=p.parse_args();r=recover(a.game_root,a.output,fields=FIELDS,group=GROUPS,source_name='road-reference-properties-source.json',limitations=['Only the three listed properties consumed by the 20-byte reference class and its visual-binding helper are recovered; unsupported queries are not absence.','Original typed values, override precedence, inherited origins and source hashes are retained. Missing parents remain explicit. Graphics and unit-simulation payloads are not implied by these declarations.','Resource-key sorting is stable serialization, not native process enumeration. Reference indices must be produced by the loader with explicit enumeration.']);print('Recovered',len(r['definitions']),'reference-class declarations;',len(r['unresolved']),'unresolved parents;',len(r['sources']),'source records')
