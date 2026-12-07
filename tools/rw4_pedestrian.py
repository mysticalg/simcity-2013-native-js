"""Decode the actual common Sim parts without a static-mesh/rig fallback."""
import math,struct
from rw4 import sections,model
from rw4_animation import read_clip

def decode_model(raw):
    ss=sections(raw);table=struct.unpack_from('<I',raw,48)[0];count=struct.unpack_from('<I',raw,32)[0]
    records=[struct.unpack_from('<6I',raw,table+i*24)for i in range(count)]
    meshes=model(raw);mesh_index=0
    for kind,data in ss:
        if kind!=0x20009:continue
        head=struct.unpack_from('<10I',data);vertex=struct.unpack_from('<7I',ss[head[9]][1]);fmt=ss[vertex[0]][1];buffer=ss[vertex[6]][1]
        stride=struct.unpack_from('>H',fmt,14)[0];number=struct.unpack_from('<H',fmt,12)[0]
        declarations=[(*struct.unpack_from('>HHH',fmt,25+i*12),fmt[31+i*12])for i in range(number)]
        indices=next((row for row in declarations if row[2]==2),None)
        weights=next((row for row in declarations if row[2]==1),None)
        mesh=meshes[mesh_index];mesh_index+=1
        mesh['sourceVertexDeclarations']=[dict(zip(['offset','type','usage','index'],row))for row in declarations]
        if indices or weights:
            if not indices or not weights or indices[1]!=6 or weights[1]not in [0,1]:raise ValueError('Unsupported original Sim skin declaration')
            mesh['skinIndex']=[];mesh['skinWeight']=[]
            for i in range(vertex[3]):
                raw_indices=struct.unpack_from('<2h',buffer,i*stride+indices[0])
                raw_weights=list(struct.unpack_from('<'+str(weights[1]+1)+'f',buffer,i*stride+weights[0]))
                if any(value<0 or value%3 for value in raw_indices)or not all(math.isfinite(value)and value>=0 for value in raw_weights)or abs(sum(raw_weights)-1)>1e-6:raise ValueError('Invalid original Sim skin values')
                mesh['skinIndex'].extend([value//3 for value in raw_indices]+[0,0])
                mesh['skinWeight'].extend(raw_weights+[0]*(4-len(raw_weights)))
    skeletons=[]
    for index,(kind,data)in enumerate(ss):
        if kind!=0x7000c:continue
        magic,unknown,mat3,hierarchy,mat4=struct.unpack_from('<5I',data)
        if magic!=0x400000 or ss[hierarchy][0]!=0x70002 or ss[mat3][0]!=0x7000f or ss[mat4][0]not in [0x70003,0x7000b]:raise ValueError('Invalid original Sim skeleton references')
        base=records[hierarchy][0];payload=ss[hierarchy][1]
        p2,p3,p1,count,identity,repeat=struct.unpack_from('<6I',payload)
        if count!=repeat or count>256 or p1!=base+24 or p2!=p1+count*4 or p3!=p1+count*8:raise ValueError('Invalid original Sim hierarchy')
        names=struct.unpack_from('<'+str(count)+'I',payload,p1-base);flags=struct.unpack_from('<'+str(count)+'I',payload,p2-base);parents=struct.unpack_from('<'+str(count)+'i',payload,p3-base)
        if any(parent>=i or parent< -1 for i,parent in enumerate(parents)):raise ValueError('Unsupported original Sim hierarchy order')
        matrices={}
        for name,ref,width in [('inverseBind',mat4,16),('matrices4x3',mat3,12)]:
            payload=ss[ref][1];pointer,number,zero1,zero2=struct.unpack_from('<4I',payload)
            if number<count or zero1 or zero2 or pointer!=records[ref][0]+16:raise ValueError('Invalid original Sim matrix table')
            values=[list(struct.unpack_from('<'+str(width)+'f',payload,16+i*width*4))for i in range(count)]
            if not all(math.isfinite(value)for row in values for value in row):raise ValueError('Nonfinite original Sim matrix')
            matrices[name]=values
        # Native affine matrices carry zero padding where a conventional4x4
        # homogeneous transform needs its last component1. Preserve raw data.
        raw_inverse=matrices['inverseBind'];inverse=[]
        for original in raw_inverse:
            value=original.copy();value[3]=value[7]=value[11]=0;value[15]=1;inverse.append(value)
        skeletons.append(dict(section=index,id=f'{identity:08x}',joints=[dict(id=f'{name:08x}',flags=flag,parent=parent)for name,flag,parent in zip(names,flags,parents)],inverseBind=inverse,sourceInverseBind=raw_inverse,matrices4x3=matrices['matrices4x3']))
    if len(skeletons)>1:raise ValueError('Multiple original Sim skeletons require explicit binding')
    for mesh in meshes:
        if 'skinIndex'in mesh:
            if not skeletons or max(mesh['skinIndex'])>=len(skeletons[0]['joints']):raise ValueError('Original Sim joint index exceeds its rig')
    clips={}
    for kind,payload in ss:
        if kind!=0xff0001:continue
        count=struct.unpack_from('<I',payload,4)[0]
        for i in range(count):
            identity,section=struct.unpack_from('<2I',payload,8+i*8);base,_,size,_,_,kind=records[section]
            if kind!=0x70001:raise ValueError('Original Sim clip table points outside animation data')
            clip=read_clip(raw[base:base+size],base)
            if skeletons and clip['skeleton']==skeletons[0]['id']:
                names={joint['id']for joint in skeletons[0]['joints']}
                if any(channel['id']not in names for channel in clip['channels']):raise ValueError('Original Sim animation channel lacks its actual joint')
                clips[f'{identity:08x}']=clip
    return dict(format=1,meshes=meshes,skeleton=skeletons[0]if skeletons else None,clips=clips,
                materialSections=[dict(section=i,bytes=data.hex())for i,(kind,data)in enumerate(ss)if kind==0x2000b])
