"""Match literal installed ArgScript agent operands to the compiled scope selector."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from dbpf import Package
from erz import Erz
from recover_event_evidence import fnv


def recover(root, output):
    folder = root/'SimCityUserData/EcoGame'
    source = Package(folder/'HeroesAndVillains-Scripts_257365692.package')
    compiled = Package(folder/'HeroesAndVillains-Scripts_277156632.package')
    key = next(k for k in compiled.index if k[0] == 0x08068aeb)
    raw = compiled.get(key)
    engine = Erz(raw)
    matches, fixtures = [], {}
    for tgi in sorted(source.index):
        if tgi[0] != 0x08068aec:
            continue
        text_raw = source.get(tgi)
        text = text_raw.decode('utf-8-sig').replace('\r\n','\n')
        for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$', text, re.M | re.S):
            name, body = block.groups()
            identity = fnv(name)
            if identity not in engine.units:
                continue
            rule = engine.unit_rule(identity)
            if rule['raw'][1] != 0x02000000:
                continue  # Do not infer other flags, creation or redirection modes.
            commands = re.findall(r'^[ \t]*agent\b[^\n]*', body, re.M)
            literal = list(re.finditer(r'^[ \t]*agent\s+(\w+)\s+(in|out|atLeast|is)\s+(\d+)[ \t]*(?:#.*)?$', body, re.M))
            if not commands or len(commands) != len(literal):
                continue  # No macro expansion, expressions or partial operand matches.
            operands = []
            lines = []
            for match in literal:
                resource, mode, count = match.groups()
                count = int(count)
                input_amount, output_amount = {'in': (count, 0), 'out': (0, count),
                    'atLeast': (count, count), 'is': (count, -count-1)}[mode]
                operands.append(dict(resource=fnv(resource), input=input_amount, output=output_amount))
                lines.append(dict(resource=resource, mode=mode, count=count,
                    sourceLine=text[:block.start(2)+match.start()].count('\n')+1))
            if rule['scopes']['nearby'] != operands:
                continue  # Different installed revisions need exact per-record agreement.
            matches.append(dict(rule=rule['id'], name=name, flags=rule['raw'][1],
                aecTgi=':'.join(f'{n:08x}' for n in tgi), aecSha256=hashlib.sha256(text_raw).hexdigest(),
                commands=lines, operands=operands, byteOffset=rule['byteOffset']))
            fixtures[rule['id']] = rule
    if len(matches) < 10 or not {'in', 'out', 'atLeast'} <= {command['mode'] for match in matches for command in match['commands']}:
        raise ValueError('Insufficient independent literal agent-scope matches')
    main_package = Package(max(folder.glob('SimCity-Scripts_*.package'), key=lambda p:int(p.stem.rsplit('_',1)[1])))
    main_key = (0x08068aeb,0x40800200,0x622b9cd7)
    main_raw = main_package.get(main_key)
    main = Erz(main_raw)
    negative_rules, negative_values, negative_tables, examples = set(), Counter(), Counter(), []
    for identity in main.units:
        rule = main.unit_rule(identity)
        for table, operands in rule['scopes'].items():
            for operand in operands:
                if operand['input'] < 0:
                    negative_rules.add(identity)
                    negative_values[operand['input']] += 1
                    negative_tables[table] += 1
                    if len(examples) < 6:
                        examples.append(dict(rule=rule['id'],byteOffset=rule['byteOffset'],flags=rule['raw'][1],table=table,**operand))
    census = dict(package=main_package.path.name,tgi=':'.join(f'{n:08x}' for n in main_key),
        sha256=hashlib.sha256(main_raw).hexdigest(),unitRules=main.unit_count,
        negativeInputRules=len(negative_rules),negativeInputOperations=sum(negative_values.values()),
        values=dict(sorted(negative_values.items())),decodedTables=dict(negative_tables),examples=examples)
    result = dict(format=1, flag=0x02000000, textPackage=source.path.name,
        compiledSource=dict(package=compiled.path.name, tgi=':'.join(f'{n:08x}' for n in key),
                            sha256=hashlib.sha256(raw).hexdigest()), matches=matches, rules=fixtures,
        guardedMainOperandCensus=census,
        limitations=[
            'Only exact literal agent operand tables and the isolated scope flag are matched across installed revisions.',
            'This does not prove all other fields or surrounding DLC behavior are unchanged.',
            'An explicit bound transaction inventory is required; nearby-unit bins are not a fallback.',
            'Creation, transport handlers, agent eligibility, dispatch, routes and automatic city traffic remain separate work.'
        ])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'assets/rules/agent-scope-source.json')
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print('Exact literal agent-scope matches:', len(result['matches']))
