"""Recover ordered Unit sink declarations and their owner-aware sink properties."""
import argparse
import hashlib
import json
from pathlib import Path

from dbpf import Package
from properties import props

BINDING_FIELDS = ['0a2725ce', '0a2725cf', '0af38802']
SINK_FIELDS = ['0a810f28', '0a810f29', '0a810f2a', '0d539515', '0d539516',
               '0b555629', '0da7921b', '0e7a94ff', '0d6727d0', '0d6727d1', '0e31ba40']
FIELDS = BINDING_FIELDS + SINK_FIELDS
PROPERTY_TYPE = 0x00b1b104


def label(key):
    return ':'.join(f'{word:08x}' for word in key)


def recover(game_root, repository, output):
    script_paths = (game_root / 'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package')
    latest = max(script_paths, key=lambda path: int(path.stem.rsplit('_', 1)[1]))
    package_paths = [latest] + [game_root / 'SimCityData' / name for name in
                               ['SimCity_Game.package', 'SimCity_Graphics.package',
                                'SimCityDataEP1.package', 'SimCity_App.package']]
    packages = [Package(path) for path in package_paths if path.exists()]
    owners = {}
    for package in packages:
        for key in package.index:
            if key[0] == PROPERTY_TYPE:
                owners.setdefault(key, package)
    containers = {}
    sources = {}
    unresolved = {}

    def load(key, ancestry=()):
        identity = label(key)
        if identity in containers:
            return containers[identity]
        if key in ancestry:
            raise ValueError('Cyclic Unit sink property inheritance ' + identity)
        package = owners.get(key)
        if package is None:
            unresolved[identity] = 'Property resource is absent from the selected installed packages'
            return None
        raw = package.get(key)
        declared = props(raw, metadata=True)
        parent = declared.get('00b2cccb')
        parent_identity = None
        if parent is not None:
            reference = parent['value']
            if parent['type'] != 32 or parent['flags'] & 0x30 or not isinstance(reference, list) or len(reference) != 3:
                raise ValueError('Unsupported Unit sink parent Key ' + identity)
            if reference[1] not in [0, PROPERTY_TYPE]:
                raise ValueError('Unsupported Unit sink parent resource type ' + identity)
            parent_key = (reference[1] or PROPERTY_TYPE, reference[2] or key[1], reference[0])
            parent_identity = label(parent_key)
            if load(parent_key, ancestry + (key,)) is None:
                unresolved[identity] = 'Inherited property resource is unavailable: ' + parent_identity
        container = dict(identity=key[2], resource=identity, parent=parent_identity,
                         properties={field: declared[field] for field in FIELDS if field in declared})
        containers[identity] = container
        sources[identity] = dict(package=package.path.name, sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw))
        return container

    def get_owned(container, field):
        while container is not None:
            if field in container['properties']:
                return container, container['properties'][field]
            parent = container['parent']
            container = containers.get(parent) if parent is not None else None
        return None

    def binding_columns(container):
        # 431fa0 binds subsequent lookups to the owner of the first array.
        current = container
        bound = False
        count = None
        columns = []
        origins = []
        for index, field in enumerate(BINDING_FIELDS):
            found = get_owned(current, field)
            if found is None or bound and found[0] is not current:
                if index == 0:
                    return dict(count=0, columns=[], origins=[], status='absent-required-array')
                columns.append(None)
                origins.append(None)
                continue
            owner, value = found
            if not bound:
                current = owner
                bound = True
            if value['type'] != 32 or not value['flags'] & 0x10:
                return dict(count=0, columns=[], origins=[], status='rejected-array-type-or-flags')
            values = value['value']
            if not isinstance(values, list):
                raise ValueError('Unsupported Unit sink array payload ' + owner['resource'] + ':' + field)
            if any(not isinstance(row, list) or len(row) != 3 or
                   any(not isinstance(word, int) or not 0 <= word <= 0xffffffff for word in row)
                   for row in values):
                raise ValueError('Invalid Unit sink declaration Key ' + owner['resource'] + ':' + field)
            if count is not None and count != len(values):
                return dict(count=0, columns=[], origins=[], status='rejected-array-count')
            count = len(values)
            columns.append(values)
            origins.append(owner['resource'])
        return dict(count=count or 0, columns=columns, origins=origins, status='read')

    catalogue_paths = {'resource-init': repository / 'assets/rules/resource-init.json',
                       'regional-population': repository / 'assets/rules/regional-population.json'}
    resource_init = json.loads(catalogue_paths['resource-init'].read_text(encoding='utf-8'))
    regional = json.loads(catalogue_paths['regional-population'].read_text(encoding='utf-8'))
    selected = [(asset, profile, 'resource-init') for asset, profile in resource_init['assets'].items()]
    selected.extend((asset, profile, 'regional-population')
                    for asset, profile in regional['resourceDefinitions']['assets'].items())
    assets = {}
    sink_ids = set()
    rule_ids = set()
    resource_ids = set()
    for asset, profile, catalogue in selected:
        unit_id = int(profile['unit'], 16)
        bindings = []
        layers = []
        for layer_index, layer in enumerate(profile['layers']):
            key = (PROPERTY_TYPE, 0x40e0c000, unit_id) if layer['core'] else (
                PROPERTY_TYPE, 0x40e0c700, int(layer['bundle'], 16))
            container = load(key)
            if container is None:
                raise ValueError('Selected Unit binding layer is unavailable ' + label(key))
            read = binding_columns(container)
            start = len(bindings)
            for row_index in range(read['count']):
                columns = [column[row_index] if column is not None else None for column in read['columns']]
                sink, rule, resource = columns
                binding = dict(bindingIndex=len(bindings), layerIndex=layer_index, rowIndex=row_index,
                               sourceResource=label(key), sinkKey=sink, ruleKey=rule, resourceKey=resource,
                               sinkId=sink[0], ruleId=rule[0] if rule is not None else None,
                               resourceId=resource[0] if resource is not None else None)
                bindings.append(binding)
                sink_ids.add(sink[0])
                if rule is not None:
                    rule_ids.add(rule[0])
                if resource is not None:
                    resource_ids.add(resource[0])
            layers.append(dict(core=layer['core'], bundle=layer['bundle'], sourceResource=label(key),
                               bindingStart=start, bindingCount=read['count'], arrayOwners=read['origins'],
                               readStatus=read['status']))
        assets[asset] = dict(unit=profile['unit'], catalogue=catalogue, layers=layers, bindings=bindings)

    sinks = {}
    sink_reference_ids = set()
    for sink_id in sorted(sink_ids):
        if sink_id in [0, 0xffffffff]:
            continue
        key = (PROPERTY_TYPE, 0x40e0c500, sink_id)
        container = load(key)
        if container is None:
            continue
        origins = {}
        for field in SINK_FIELDS:
            found = get_owned(container, field)
            if found is not None:
                origins[field] = found[0]['resource']
                if field in ['0a810f28', '0d6727d0'] and found[1]['type'] == 32:
                    value = found[1]
                    references = value['value'] if value['flags'] & 0x30 else [value['value']]
                    for reference in references:
                        if not isinstance(reference, list) or len(reference) != 3:
                            raise ValueError('Invalid sink reference Key ' + found[0]['resource'] + ':' + field)
                        sink_reference_ids.add(reference[0])
        sinks[f'{sink_id:08x}'] = dict(logicalProperties=label(key), propertyOwners=origins)

    result = dict(format=1, role='original-unit-sink-bindings', bindingFields=BINDING_FIELDS,
                  sinkFields=SINK_FIELDS, packagePriority=[package.path.name for package in packages],
                  catalogues={name: dict(file=str(path.relative_to(repository)).replace('\\', '/'),
                                         sha256=hashlib.sha256(path.read_bytes()).hexdigest())
                              for name, path in catalogue_paths.items()},
                  assets=assets, sinks=sinks, propertySets=dict(sorted(containers.items())),
                  referencedIds=dict(sinks=sorted(sink_ids), rules=sorted(rule_ids),
                                     bindingResources=sorted(resource_ids), sinkResources=sorted(sink_reference_ids),
                                     resources=sorted(resource_ids | sink_reference_ids)),
                  sources=dict(sorted(sources.items())), unresolved=unresolved,
                  scope=['All binding layers from the selected existing lot and regional Unit catalogues retain their supplied order.',
                         'Typed declarations retain their actual inheritance containers and source property owners.',
                         'Sink, rule and resource identities remain raw IDs and Keys. Runtime registry indices are supplied by the registry owner.',
                         'Only the listed binding and sink-finalizer fields may be queried through these property sets.'])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', required=True, type=Path)
    parser.add_argument('--repository', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'assets/rules/unit-sink-bindings.json')
    args = parser.parse_args()
    result = recover(args.game_root, args.repository, args.output)
    print(json.dumps(dict(assets=len(result['assets']), bindings=sum(len(asset['bindings']) for asset in result['assets'].values()),
                          sinks=len(result['sinks']), propertySets=len(result['propertySets']), unresolved=len(result['unresolved']))))
