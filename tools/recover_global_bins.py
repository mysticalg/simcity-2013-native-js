"""Recover explicit original global-bin declarations, retaining ambiguous capacities."""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
from dbpf import Package
from properties import props


def recover(root, output):
    source = max((root / 'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),
                 key=lambda p: int(p.stem.rsplit('_', 1)[1]))
    package = Package(source)
    resources, receipts = defaultdict(list), {}
    for key in sorted(package.index):
        if key[:2] != (0x00b1b104, 0x40e0c700):
            continue
        raw = package.get(key)
        fields = props(raw)
        if '0a8df590' not in fields:
            continue
        ids = fields['0a8df590']
        capacities = fields.get('0a8df591')
        amounts = fields.get('0a8df592')
        if capacities is None or amounts is None or not len(ids) == len(capacities) == len(amounts):
            raise ValueError('Missing or unaligned explicit global-bin columns')
        bundle = f'{key[2]:08x}'
        receipts[bundle] = dict(tgi=':'.join(f'{n:08x}' for n in key),
                               sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw))
        for index, (identity, capacity, amount) in enumerate(zip(ids, capacities, amounts)):
            if not isinstance(capacity, int) or not isinstance(amount, int) or not 0 <= amount <= capacity <= 0x7fffffff:
                raise ValueError('Unsupported original global-bin declaration')
            resources[f'{identity[0]:08x}'].append(dict(bundle=bundle, index=index, capacity=capacity, amount=amount))
    result = dict(format=1,
                  source=dict(package=source.name, sha256=hashlib.sha256(source.read_bytes()).hexdigest()),
                  columns=dict(resources='0a8df590', capacities='0a8df591', amounts='0a8df592'),
                  bundles=receipts, resources=dict(sorted(resources.items())),
                  limitations=[
                      'Explicit declarations in the latest installed main script package only; not complete addon precedence.',
                      'Different declarations for one resource are retained; runtime selection rejects conflicting capacities.',
                      'Bootstrap amounts are a separate observation, not a source of invented capacities.',
                      'Inherited registration, live overrides, scheduler state and full global simulation remain incomplete.'
                  ])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', required=True, type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'assets/rules/global-bins.json')
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print(json.dumps(dict(bundles=len(result['bundles']), resources=len(result['resources']),
                          rows=sum(map(len, result['resources'].values())),
                          conflictingCapacities=sum(len({r['capacity'] for r in rows}) > 1 for rows in result['resources'].values()))))
