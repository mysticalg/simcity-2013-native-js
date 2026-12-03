"""Bounded reader for the installed ERZ 5/2/14 rule container.

Format reference: OpenSCP crates/dbpf/src/erz.rs and rule-definition-fields notes.
This decodes records; it does not implement the complete GlassBox scheduler.
"""
from pathlib import Path
import struct

class Erz:
    def __init__(self, data):
        self.data = data
        self.pos = 0
        self.version = [self.u32(), self.u32(), self.u32()]
        names = self.take(1)[0]
        if self.version != [5, 2, 14] or names != 0:
            raise ValueError('Only name-free ERZ 5/2/14 is supported')
        self.unit_count = self.u32()
        for _ in range(self.unit_count):
            row = self.words(36)
            self.take(row[33] * 12)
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
        for _ in range(self.zone_count):
            self.take(21)
            self.take(self.u32() * 12)
            self.take(self.u32() * 12)
            self.take(self.u32() * 8)
        self.take(self.u32() * 8)
        for _ in range(2):
            for _ in range(self.u32()):
                self.take(self.u32() * 20)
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

    def global_rule(self, rule_id):
        record = self.globals[rule_id]
        raw = record['raw']
        offset, count = raw[3:5]
        if count > 100000 or (count and offset + count * 12 > len(self.pool)):
            raise ValueError('Global resource operations exceed pool bounds')
        ops = [dict(zip(('resource', 'input', 'output'), struct.unpack_from('<Iii', self.pool, offset + j * 12))) for j in range(count)]
        return dict(id=f'{rule_id:08x}', byteOffset=record['offset'], operations=ops,
                    minApply=raw[7], maxApply=raw[8], applyResource=raw[9],
                    fromBinCount=raw[6], testMask=raw[10:12], testValue=raw[12:14],
                    setMask=raw[14:16], setValue=raw[16:18], onSuccessRule=f'{raw[19]:08x}')
