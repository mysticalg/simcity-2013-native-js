"""Recover the installed small turbine's wind bundle without scheduling its leaves."""
from pathlib import Path
import argparse
import hashlib
import json
from dbpf import Package
from erz import Erz
from recover_resource_init import recover as recover_init


def recover(root, output):
    definitions = recover_init(root, None)
    asset_id, bundle_id = 'd552c1f3-5dc95780', '3f5dc168'
    asset = definitions['assets'][asset_id]
    layer = next(row for row in asset['layers'] if row['bundle'] == bundle_id)
    package = Package(max((root / 'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),
                          key=lambda p: int(p.stem.rsplit('_', 1)[1])))
    key = (0x08068aeb, 0x40800200, 0x622b9cd7)
    raw = package.get(key)
    engine = Erz(raw)
    pending = [ref[0] for rows in layer['ruleRegistrations'].values() for ref in rows]
    rules = {}
    while pending:
        identity = pending.pop()
        if identity in (0, 0xffffffff) or f'{identity:08x}' in rules:
            continue
        if len(rules) >= 1024:
            raise ValueError('Wind bundle graph exceeds extraction bound')
        rule = engine.unit_rule(identity)
        rules[rule['id']] = rule
        if not rule['transports']:
            pending.extend(int(rule[name], 16) for name in ('onSuccessRule', 'onFailRule'))
    result = dict(
        format=1,
        source=dict(package=package.path.name, tgi=':'.join(f'{part:08x}' for part in key),
                    sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw)),
        asset=asset_id, bundle=bundle_id,
        registrations=layer['ruleRegistrations'], declarations=layer['declarations'],
        floatProperties=asset['floatProperties'], propertySources=definitions['sources'],
        rules=dict(sorted(rules.items())),
        limitations=[
            'Only the small turbine wind bundle; other enabled bundles remain separate.',
            'Registration columns are preserved; event registrations are not periodic roots.',
            'Graph traversal stops at transport creation, not at handler or agent-test gates.',
            'Agent tests, flags, unsupported property/bin modes, global capacities and scheduler phase remain required.',
            'Animation input is not a recovered continuous phase controller or spin rate.',
            'No current-executable timing or gameplay trace is claimed.'
        ])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', required=True, type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'assets/rules/wind.json')
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print(json.dumps(dict(rules=len(result['rules']), registrations=result['registrations'])))
