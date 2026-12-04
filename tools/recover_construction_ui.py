"""Recover declarative road-tool UI identities without executing original scripts."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from dbpf import Package


def recover(root, assets):
    package = Package(root/'SimCityData/SimCity_Game.package')
    key = (0x67771f5c, 0x40464200, 0x7ccc548c)
    raw = package.get(key)
    source = raw.decode('utf-8-sig')
    prefix = r'simcity\.cToolPaletteUIHandler\.'
    constants = dict((name, int(value)) for name, value in re.findall(
        prefix+r'(k(?:RoadType|BtnDraw|KeyTriggerDraw)\w+)=(\d+)', source))
    expected = {'Curvy': 0, 'Straight': 1, 'Grid': 2, 'Arc': 3, 'Circle': 4}
    if {name: constants.get('kRoadType'+name) for name in expected} != expected:
        raise ValueError('Unsupported original road-mode definitions')
    modes = []
    for name, identity in expected.items():
        trigger = 'Rectangle' if name == 'Grid' else name
        button = constants['kBtnDraw'+name]
        # Verify the original click handler sends this mode; do not infer the
        # mapping from visual button order or cursor property registry labels.
        pattern = prefix+'kBtnDraw'+name+r':.{0,420}?'+prefix+'kRoadType'+name
        if not re.search(pattern, source, re.S):
            raise ValueError('Original road button/command mapping not found: '+name)
        modes.append({'name': 'Rectangle' if name == 'Grid' else name,
                      'nativeName': name, 'value': identity, 'buttonId': button,
                      'keyTriggerId': constants.get('kKeyTriggerDraw'+trigger)})
    command = re.search(r'simcity\.kCommandRoadDrawType="([^"]+)"', source)
    guide = re.search(prefix+r'kOptionIDRoadGuides=(\d+)', source)
    # Initialization is minified differently across script exports; locate the
    # first command after the UI's explicit last-used-road reset instead.
    initialization = source.index('this.mLastEditorUsedRoadControlID=this.mLastUsedRoadControlID=0;')
    if 'kRoadTypeStraight' not in source[initialization:initialization+260]:
        raise ValueError('Original default road mode was not verified')
    if not command or not guide:
        raise ValueError('Original road UI bridge or guide option missing')
    result = {'format': 1, 'source': {'package': package.path.name,
               'tgi': ':'.join(f'{n:08x}' for n in key),
               'sha256': hashlib.sha256(raw).hexdigest()},
              'command': command[1], 'defaultMode': expected['Straight'],
              'guideOption': int(guide[1]), 'modes': modes,
              'scope': 'Recovered UI identities only. Native drawing geometry, world queries and commit behavior require separate integration.'}
    target = assets/'rules/construction-ui.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(r'C:\Program Files\EA Games\SimCity'))
    parser.add_argument('--assets', type=Path, default=Path(__file__).resolve().parents[1]/'assets')
    args = parser.parse_args()
    print(json.dumps(recover(args.root, args.assets), indent=2))
