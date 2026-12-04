"""Bounded native LocRot clip reader; opaque controller flags are retained."""
import math,struct

def read_clip(data,base):
    if len(data)<48:raise ValueError('Truncated native animation header')
    names,count,skeleton,field_c,pdata,pend,repeat,field_1c,length,field_24,flags,info=struct.unpack_from('<8If3I',data)
    if not 0<count<=4096 or count!=repeat or not math.isfinite(length) or length<=0:
        raise ValueError('Invalid native animation header')
    def relative(pointer,size):
        offset=pointer-base
        if offset<0 or offset+size>len(data):raise ValueError('Native animation pointer exceeds section')
        return offset
    np=relative(names,count*4);ip=relative(info,count*12)
    relative(pdata,0);relative(pend,0)
    ids=struct.unpack_from('<'+'I'*count,data,np)
    rows=[struct.unpack_from('<3I',data,ip+i*12) for i in range(count)];channels=[]
    for i,(start,stride,components) in enumerate(rows):
        if components!=0x101 or stride not in [32,36] or start<48 or start+stride>len(data):
            raise ValueError('Unsupported native animation channel')
        end=rows[i+1][0] if i+1<count else len(data)
        if end<=start or end>len(data):raise ValueError('Invalid native animation channel boundary')
        keys=[];last=-1
        for offset in range(start,end-stride+1,stride):
            values=struct.unpack_from('<8f',data,offset);time=values[7]
            if i+1==count and time<last and not any(data[offset:]):break # Native zero padding.
            if not all(math.isfinite(v) for v in values) or time<last or not 0<=time<=length+1e-6:
                raise ValueError('Invalid native animation key time')
            if not .99<=sum(v*v for v in values[:4])<=1.01:raise ValueError('Invalid native animation quaternion')
            keys.append(dict(time=time,rotation=list(values[:4]),translation=list(values[4:7])));last=time
        if not keys:raise ValueError('Empty native animation channel')
        channels.append(dict(id=f'{ids[i]:08x}',stride=stride,components=components,keys=keys))
    return dict(skeleton=f'{skeleton:08x}',length=length,flags=flags,fieldC=field_c,
                field1C=field_1c,field24=field_24,channels=channels)
