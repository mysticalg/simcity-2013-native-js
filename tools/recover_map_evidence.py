"""Verify map identities against the installed UI, without writing game files."""
import argparse, hashlib, json, re
from pathlib import Path
from dbpf import Package

DEFINITIONS = {
    'WaterTable': '0f92dc56', 'CoalDeposit': 'd779c976',
    'OreDeposit': 'd74af22b', 'OilReservoir': '76d10ff2', 'Wind': '5b9db0f3',
}

def recover(root, output):
    package = Package(root / 'SimCityData/SimCity_Game.package')
    key = (0x67771f5c, 0x40464200, 0x7ccc548c)
    raw = package.get(key)
    fields = {}
    for name, expected in DEFINITIONS.items():
        matches = set(re.findall(rb'kMapID' + name.encode() + rb'\s*=\s*(\d+)', raw))
        if matches != {str(int(expected, 16)).encode()}:
            raise ValueError('Installed map identity changed: ' + name)
        fields[name] = expected
    resources={}
    for name,expected in {'WindDirection':'3136055a','WindSpeed':'66e9b6bc'}.items():
        matches=set(re.findall(rb'kResourceID'+name.encode()+rb'\s*=\s*(\d+)',raw))
        if matches!={str(int(expected,16)).encode()}:
            raise ValueError('Installed wind resource identity changed: '+name)
        resources[name]=expected
    result = dict(resources=resources,package=package.path.name, tgi=[f'{n:08x}' for n in key],
                  sha256=hashlib.sha256(raw).hexdigest(), fields=fields,
                  limitations=['Map identities are source verified; display palettes and per-city normalization are presentation choices.',
                               'Bootstrap fields are starting conditions. Native field updates and depletion are not implemented.',
                               'Wind map values are not the global WindSpeed resource or turbine power output.'])
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    return result

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'assets/rules/map-fields.json')
    args = parser.parse_args()
    print(json.dumps(recover(args.game_root, args.output)))
