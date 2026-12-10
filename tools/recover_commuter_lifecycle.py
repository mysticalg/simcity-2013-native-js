"""Recover worker continuations across transport boundaries, without executing them."""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package
from erz import Erz


def recover(root, output):
    folder = root / 'SimCityUserData/EcoGame'
    package = Package(max(folder.glob('SimCity-Scripts_*.package'),
                          key=lambda p: int(p.stem.rsplit('_', 1)[1])))
    key = (0x08068aeb, 0x40800200, 0x622b9cd7)
    raw = package.get(key)
    engine = Erz(raw)
    roots = ['07a49947', '2e5c8ce0', 'e9fc4c3d']
    pending = [int(value, 16) for value in roots]
    rules = {}
    while pending:
        identity = pending.pop()
        if identity in (0, 0xffffffff) or f'{identity:08x}' in rules:
            continue
        if len(rules) >= 4096:
            raise ValueError('Worker continuation graph exceeds recovery bound')
        rule = engine.unit_rule(identity)
        rules[rule['id']] = rule
        # A successful send can have further accounting and eligibility work.
        # Stopping at a transport-bearing rule omitted those original records.
        pending.extend(int(rule[field], 16)
                       for field in ['onSuccessRule', 'onFailRule'])
    result = dict(format=1, source=dict(package=package.path.name,
                  tgi=':'.join(f'{v:08x}' for v in key),
                  sha256=hashlib.sha256(raw).hexdigest()), roots=roots,
                  rules=dict(sorted(rules.items())),
                  boundaries=[identity for identity, rule in sorted(rules.items())
                              if rule['transports'] or rule['transportId']],
                  limitations=[
                      'Continuation closure from three worker roots, not a complete commuter lifecycle.',
                      'Destination arrival/return/event roots and population initialization are separate.',
                      'No registration timing, transaction ownership or resource quantities are inferred.',
                      'Recovery does not execute these records or enable live traffic.'])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print(json.dumps(dict(records=len(result['rules']), boundaries=len(result['boundaries']))))
