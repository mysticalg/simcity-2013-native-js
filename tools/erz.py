"""Bounded reader for the installed ERZ 5/2/14 rule container.

Format reference: OpenSCP crates/dbpf/src/erz.rs and rule-definition-fields notes.
This decodes records; it does not implement the complete GlassBox scheduler.
"""
from pathlib import Path
import struct, math

class Erz:
    def __init__(self, data):
        self.data = data
        self.pos = 0
        self.version = [self.u32(), self.u32(), self.u32()]
        names = self.take(1)[0]
        if self.version != [5, 2, 14] or names != 0:
            raise ValueError('Only name-free ERZ 5/2/14 is supported')
        self.unit_count = self.u32()
        self.units = {}
        for _ in range(self.unit_count):
            offset = self.pos
            row = self.words(34)
            transports = []
            for _ in range(row[33]):
                sink,life_min,life_max = struct.unpack('>Iff', self.take(12))
                transports.append(dict(sink=sink,life=[life_min,life_max]))
            row.extend(self.words(2))
            if row[0] in self.units:
                raise ValueError('Duplicate unit rule ID')
            self.units[row[0]] = {'offset': offset, 'raw': row, 'transports': transports}
        self.map_version, self.map_count = self.u32(), self.u32()
        self.take(self.map_count * 72)
        self.global_version, self.global_count = self.u32(), self.u32()
        self.globals = {}
        for _ in range(self.global_count):
            offset = self.pos
            raw = self.words(26)
            if raw[0] in self.globals:
                raise ValueError('Duplicate global rule ID')
            self.globals[raw[0]] = {'offset': offset, 'raw': raw}
        self.zone_version, self.zone_count = self.u32(), self.u32()
        if (self.map_version, self.global_version, self.zone_version) != (5, 8, 2):
            raise ValueError("Unsupported ERZ section versions")
        self.zones = {}
        for _ in range(self.zone_count):
            offset = self.pos
            header = self.take(21)
            identity = struct.unpack_from('>I', header)[0]
            if identity in self.zones:
                raise ValueError('Duplicate original zone rule ID')
            # Preserve exact stored rows without assigning guessed execution
            # semantics to their fields or the native zone-geometry handler.
            arrays = []
            for width in [12, 12, 8]:
                count = self.u32()
                raw = self.take(count * width)
                arrays.append([raw[i:i+width].hex() for i in range(0,len(raw),width)])
            self.zones[identity] = dict(offset=offset,header=header.hex(),arrays=arrays)
        self.unit_prop_map = {}
        for _ in range(self.u32()):
            rule,index=self.words(2)
            if rule in self.unit_prop_map:raise ValueError('Duplicate UnitRule property mapping')
            self.unit_prop_map[rule]=index
        self.unit_prop_sets=[]
        for _ in range(self.u32()):
            operations=[]
            for _ in range(self.u32()):
                offset=self.pos
                prop,mul,add,d32,d16,d8,op=struct.unpack('>IffIHBB',self.take(20))
                operations.append(dict(byteOffset=offset,property=prop,multiplier=mul,addend=add,data32=d32,data16=d16,data8=d8,opId=op))
            self.unit_prop_sets.append(operations)
        if any(index>=len(self.unit_prop_sets) for index in self.unit_prop_map.values()):
            raise ValueError('UnitRule property mapping exceeds set bounds')
        self.global_prop_sets = []
        for _ in range(self.u32()):
            self.global_prop_sets.append(self.take(self.u32()*20).hex())
        self.pool = self.take(self.u32())
        if self.pos != len(data):
            raise ValueError('Unconsumed ERZ bytes')

    def take(self, size):
        if size < 0 or self.pos + size > len(self.data):
            raise ValueError('Truncated ERZ resource')
        start = self.pos
        self.pos += size
        return self.data[start:self.pos]

    def u32(self):
        return struct.unpack('>I', self.take(4))[0]

    def words(self, count):
        return list(struct.unpack('>' + 'I' * count, self.take(count * 4)))

    def zone_schedule(self, rule_id):
        """Decode the common schedule pointer; do not execute zone selection."""
        header=bytes.fromhex(self.zones[rule_id]['header'])
        offset=struct.unpack_from('>I',header,8)[0]
        if offset==0xffffffff:return None
        if offset+68>len(self.pool):raise ValueError('Zone schedule exceeds pool bounds')
        v=struct.unpack_from('<3i3I6ffIiff',self.pool,offset)
        if not all(math.isfinite(n) for n in [*v[6:13],*v[15:17]]):raise ValueError('Invalid zone schedule values')
        return dict(poolOffset=offset,priority=v[0],rate=v[1],counterOffset=v[2],
                    windows=[dict(period=v[3+i],start=v[6+2*i],end=v[7+2*i]) for i in range(3)],
                    triggerTime=v[12],triggerPeriod=v[13],triggerCount=v[14],triggerVariance=v[15],chance=v[16])

    def global_rule(self, rule_id):
        record = self.globals[rule_id]
        raw = record['raw']
        offset, count = raw[3:5]
        if count > 100000 or (count and offset + count * 12 > len(self.pool)):
            raise ValueError('Global resource operations exceed pool bounds')
        ops = [dict(zip(('resource', 'input', 'output'), struct.unpack_from('<Iii', self.pool, offset + j * 12))) for j in range(count)]
        offset, count = raw[5:7]
        if count > 100000 or (count and offset + count * 8 > len(self.pool)):
            raise ValueError('Global dynamic bin operations exceed pool bounds')
        rows = []
        for j in range(count):
            source, target, slot, resource = struct.unpack_from('<BBHI', self.pool, offset+j*8)
            rows.append(dict(sourceScopeIndex=source&15,readRemainingCapacity=bool(source&16),
                             targetScopeIndex=target&15,writeMode=target>>4,targetOperationIndex=slot,
                             sourceResource=resource,rawSourceFlags=source,rawTargetFlags=target))
        schedule = None
        if raw[2] != 0xffffffff:
            if raw[2]+68 > len(self.pool):raise ValueError('Global schedule exceeds pool bounds')
            v=struct.unpack_from('<3i3I6ffIiff',self.pool,raw[2])
            if not all(math.isfinite(n) for n in [*v[6:13],*v[15:17]]):
                raise ValueError('Invalid global schedule values')
            schedule=dict(priority=v[0],rate=v[1],counterOffset=v[2],
                          windows=[dict(period=v[3+i],start=v[6+2*i],end=v[7+2*i]) for i in range(3)],
                          triggerTime=v[12],triggerPeriod=v[13],triggerCount=v[14],triggerVariance=v[15],chance=v[16])
        return dict(id=f'{rule_id:08x}', byteOffset=record['offset'], operations=ops,
                    raw=raw, flags=raw[1], schedule=schedule, fromBinOperations=rows,
                    globalPropertySetsPresent=any(self.global_prop_sets),
                    minApply=raw[7], maxApply=raw[8], applyResource=raw[9],
                    fromBinCount=raw[6], testMask=raw[10:12], testValue=raw[12:14],
                    setMask=raw[14:16], setValue=raw[16:18], onSuccessRule=f'{raw[19]:08x}',
                    onFailRule=f'{raw[23]:08x}')

    def unit_rule(self, rule_id):
        record = self.units[rule_id]
        raw = record['raw']
        scopes = {}
        for name, index in [('local',3),('nearby',5),('map',7),('global',9)]:
            offset,count = raw[index:index+2]
            if count > 100000 or (count and offset + count * 12 > len(self.pool)):
                raise ValueError('Unit resource operations exceed pool bounds')
            scopes[name] = [dict(zip(('resource','input','output'),struct.unpack_from('<Iii',self.pool,offset+j*12))) for j in range(count)]
        offset,count=raw[11:13]
        if count>100000 or (count and offset+count*8>len(self.pool)):
            raise ValueError('Unit dynamic bin operations exceed pool bounds')
        from_bins=[]
        for j in range(count):
            source,target,slot,resource=struct.unpack_from('<BBHI',self.pool,offset+j*8)
            from_bins.append(dict(sourceScopeIndex=source&15,readRemainingCapacity=bool(source&16),targetScopeIndex=target&15,writeMode=target>>4,targetOperationIndex=slot,sourceResource=resource,rawSourceFlags=source,rawTargetFlags=target))
        schedule = None
        if raw[2] != 0xffffffff:
            if raw[2]+68 > len(self.pool):raise ValueError('Unit schedule exceeds pool bounds')
            v=struct.unpack_from('<3i3I6ffIiff',self.pool,raw[2])
            schedule=dict(priority=v[0],rate=v[1],counterOffset=v[2],windows=[dict(period=v[3+i],start=v[6+2*i],end=v[7+2*i]) for i in range(3)],triggerTime=v[12],triggerPeriod=v[13],triggerCount=v[14],triggerVariance=v[15],chance=v[16])
        local_control = None
        control_tail = []
        if raw[13] != 0xffffffff:
            if raw[13]+64 > len(self.pool):raise ValueError('Unit controls exceed pool bounds')
            words=struct.unpack_from('<16I',self.pool,raw[13])
            local_control=dict(testMask=list(words[0:2]),testValue=list(words[2:4]),setMask=list(words[4:6]),setValue=list(words[6:8]))
            control_tail=list(words[8:16])
        offset,count=raw[31:33]
        if count>100000 or (count and offset+count*12>len(self.pool)):
            raise ValueError('Unit agent tests exceed pool bounds')
        agent_tests=[]
        for j in range(count):
            at=offset+j*12
            type_id,low,high=struct.unpack_from('<Iff',self.pool,at)
            bits=list(struct.unpack_from('<2I',self.pool,at+4))
            if not math.isfinite(low) or not math.isfinite(high) or low>high:
                raise ValueError('Invalid native agent-test range')
            agent_tests.append(dict(typeId=type_id,range=[low,high],rangeBits=bits,poolOffset=at))
        def events(index):
            offset,count=raw[index:index+2]
            if count>100000 or (count and offset+count*12>len(self.pool)):
                raise ValueError('Unit event table exceeds pool bounds')
            rows=[]
            for j in range(count):
                at=offset+j*12
                type_id,flags,value,parameter=struct.unpack_from('<HHII',self.pool,at)
                rows.append(dict(type=type_id,flags=flags,value=value,parameter=parameter,poolOffset=at))
            return rows
        return dict(id=f'{rule_id:08x}',byteOffset=record['offset'],raw=raw,scopes=scopes,schedule=schedule,
                    minApply=raw[15],maxApply=raw[16],onSuccessRule=f'{raw[19]:08x}',onFailRule=f'{raw[23]:08x}',
                    transports=record['transports'],transportId=raw[34],handlerId=raw[35],agentTests=agent_tests,successEvents=events(20),failureEvents=events(24),propertyOperations=self.unit_prop_sets[self.unit_prop_map[rule_id]] if rule_id in self.unit_prop_map else [],fromBinCount=raw[12],fromBinOperations=from_bins,localControl=local_control,controlTailWords=control_tail)
