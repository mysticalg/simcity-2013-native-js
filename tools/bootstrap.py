"""Read the map/unit/path prefix of shipped EcoGame bootstrap states.

This never searches player saves and never writes to the installation.
Format reference: OpenSCP sc-properties/region_state.rs, MIT attribution retained.
"""
import math
import struct

class Reader:
    def __init__(self, data):
        self.data, self.pos = data, 0
    def take(self, n):
        if n < 0 or self.pos + n > len(self.data): raise ValueError('Truncated bootstrap state')
        p = self.pos; self.pos += n; return self.data[p:self.pos]
    def u(self): return struct.unpack('>I', self.take(4))[0]
    def count(self, maximum):
        n = self.u()
        if n > maximum: raise ValueError('Bootstrap count exceeds supported bounds')
        return n
    def floats(self, n):
        v = list(struct.unpack('>'+'f'*n, self.take(n*4)))
        if not all(math.isfinite(x) for x in v): raise ValueError('Non-finite bootstrap coordinate')
        return v
    def slots(self):
        n=self.count(1000000); count=self.count(n); free=set(self.u() for _ in range(count))
        if len(free)!=count or any(i>=n for i in free): raise ValueError('Invalid bootstrap free slots')
        return n,free

def read_global_state(data, prefix_bytes):
    """Read zones and global amounts after the validated path prefix.

    Capacities are script declarations, not part of this serialized table.
    Later scheduling/transaction sections remain deliberately unconsumed.
    """
    if not isinstance(prefix_bytes, int) or not 0 <= prefix_bytes <= len(data):
        raise ValueError('Invalid bootstrap prefix offset')
    r=Reader(data);r.pos=prefix_bytes
    count,max_slots,version=r.count(1000000),r.count(1000000),r.u()
    if count>max_slots or version>3:
        raise ValueError('Unsupported bootstrap zone table')
    seen=set()
    for _ in range(count):
        slot=r.u()
        if slot>=max_slots or slot in seen:raise ValueError('Invalid bootstrap zone slot')
        seen.add(slot);r.u() # Zone entry ID, not a resource ID.
        r.take(r.count(1000000)*12) # Cell spans.
        r.take(r.count(1000000)*8) # Path slots and first span indices.
        spans,_=r.slots();r.take(spans*12)
        if version>1:r.u() # Creation tick.
        if version==3:r.take(r.count(16383)*8+8) # Zone bins and controls.
    bins={}
    for _ in range(r.count(16383)):
        id=r.u();amount=struct.unpack('>i',r.take(4))[0]
        if id in bins:raise ValueError('Duplicate bootstrap global resource')
        bins[id]=amount
    flags=list(struct.unpack('>2I',r.take(8)))
    return dict(zoneVersion=version,zoneCount=count,bins=bins,controlWords=flags,
                consumedBytes=r.pos,remainingBytes=len(data)-r.pos)

def read_state(data):
    r=Reader(data); version=r.u()
    if version not in [17,18,20]: raise ValueError('Unsupported EcoGame bootstrap version')
    r.take(8); r.take(r.count(256)*8); environment=r.u(); r.take(r.count(16384)*8); ticks,next_uid=r.u(),r.u()
    if version<=18 and r.u()!=0: raise ValueError('Unsupported nonempty skill-state extension')
    n=r.count(1024); map_version=r.u()
    if map_version not in [3,4]: raise ValueError('Unsupported bootstrap map version')
    maps=[]
    for _ in range(n):
        id=r.u(); count=r.count(4194304); size=math.isqrt(count)
        if not size or size*size!=count: raise ValueError('Bootstrap map is not square')
        values=list(struct.unpack('>'+'i'*count,r.take(count*4)))
        total=struct.unpack('>q' if map_version==4 else '>i',r.take(8 if map_version==4 else 4))[0]
        if sum(values)!=total: raise ValueError(f'Bootstrap map {id:08x} sum mismatch')
        maps.append(dict(id=id,size=size,values=values))
    n=r.count(1000000); max_slots=r.count(1000000)
    if n>max_slots or r.u()!=13: raise ValueError('Unsupported bootstrap unit table')
    units=[];seen=set()
    for _ in range(n):
        slot=r.u()
        if slot>=max_slots or slot in seen: raise ValueError('Invalid bootstrap unit slot')
        seen.add(slot);id,uid,graphics_group,graphics_state=r.u(),r.u(),r.u(),r.u();r.take(8);flags=struct.unpack('>H',r.take(2))[0]
        if flags&~15: raise ValueError('Unsupported transform flags')
        scale=r.floats(1)[0] if flags&1 else 1.0
        rotation=r.floats(9) if flags&2 else [1,0,0,0,1,0,0,0,1]
        position=r.floats(3) if flags&4 else [0,0,0]
        r.take(16);r.take(r.count(16383)*8);r.take(r.count(max_slots)*4)
        units.append(dict(id=id,uid=uid,graphicsGroup=graphics_group,graphicsState=graphics_state,scale=scale,rotation=rotation,position=position))
    if r.u()!=6: raise ValueError('Unsupported path-set version')
    n,free_points=r.slots();points=[r.floats(3) for _ in range(n)]
    n,free_tangents=r.slots();tangents=[r.floats(3) for _ in range(n)]
    n,free=r.slots();segments=[list(struct.unpack('>7i',r.take(28))) for i in range(n) if i not in free]
    if r.count(1000000)!=len(points): raise ValueError('Path metadata count mismatch')
    r.take(len(points)*16);n,free=r.slots();paths=[None]*n
    for i in range(n):
        if i not in free: paths[i]=r.u();r.take(20)
    n,free=r.slots();r.take((n-len(free))*24);curves=[]
    for s in segments:
        if min(s[:2])<0 or any(i>=len(points) or i in free_points for i in s[:2]): raise ValueError('Invalid path point')
        a,b=points[s[0]],points[s[1]]
        def tangent(i):
            if i<0:return [b[k]-a[k] for k in range(3)]
            if i>=len(tangents) or i in free_tangents:raise ValueError('Invalid tangent slot')
            return tangents[i]
        ta,tb=tangent(s[2]),tangent(s[3]);path=s[6]
        if path<0 or path>=len(paths) or paths[path] is None: raise ValueError('Invalid segment path')
        curves.append(dict(entryId=paths[path],path=path,controls=[a,[a[k]+ta[k]/3 for k in range(3)],[b[k]-tb[k]/3 for k in range(3)],b]))
    return dict(version=version,environment=environment,ticks=ticks,nextUid=next_uid,maps=maps,units=units,curves=curves,consumedPrefixBytes=r.pos,totalBytes=len(data))
