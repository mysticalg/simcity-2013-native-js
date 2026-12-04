"""Bounded reader for the installed Wwise v65 bank's direct UI sound paths."""
import hashlib
import struct

class _Objects:
    def __init__(self, banks):
        self.rows={}
        for key,bank in banks.items():
            for identity,node in bank.objects.items():self.rows.setdefault(identity,[]).append((key,node))
    def get(self,identity):
        rows=self.rows.get(identity,[])
        if not rows:return None
        if len({node['sha256'] for _,node in rows})!=1:raise ValueError('Ambiguous Wwise object definition')
        return rows[0][1]

class WwiseCatalog:
    def __init__(self,resources):
        self.banks={key:WwiseBank(raw) for key,raw in resources}
        self.objects=_Objects(self.banks)
    def direct_clip(self,event):return WwiseBank.direct_clip(self,event)
    def media(self,identity):
        rows=[(key,bank.media_bytes(identity)) for key,bank in self.banks.items() if identity in bank.media]
        if not rows:raise ValueError('Missing embedded Wwise media')
        if len({hashlib.sha256(data).digest() for _,data in rows})!=1:raise ValueError('Ambiguous Wwise media payload')
        return rows[0]

class WwiseBank:
    def __init__(self, data):
        self.data=data;self.chunks={};self.objects={};self.media={};at=0
        while at<len(data):
            if at+8>len(data):raise ValueError('Truncated Wwise chunk header')
            tag,size=struct.unpack_from('<4sI',data,at);start=at+8;end=start+size
            if end>len(data) or tag in self.chunks:raise ValueError('Invalid Wwise chunk bounds or duplicate')
            self.chunks[tag]=(start,data[start:end]);at=end
        header=self.chunks.get(b'BKHD',(0,b''))[1]
        if len(header)<4 or struct.unpack_from('<I',header)[0]!=65:
            raise ValueError('Unsupported Wwise bank version')
        self.version=65
        if b'HIRC' in self.chunks:
            start,body=self.chunks[b'HIRC']
            if len(body)<4:raise ValueError('Truncated Wwise object count')
            count=struct.unpack_from('<I',body)[0];at=4
            if count>100000:raise ValueError('Excessive Wwise object count')
            for _ in range(count):
                if at+5>len(body):raise ValueError('Truncated Wwise object header')
                kind,size=struct.unpack_from('<BI',body,at);end=at+5+size
                if size<4 or end>len(body):raise ValueError('Invalid Wwise object bounds')
                identity=struct.unpack_from('<I',body,at+5)[0]
                if identity in self.objects:raise ValueError('Duplicate Wwise object identity')
                raw=body[at:end]
                self.objects[identity]=dict(type=kind,body=body[at+9:end],offset=start+at,
                                            sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw))
                at=end
            if at!=len(body):raise ValueError('Unconsumed Wwise object bytes')
        if b'DIDX' in self.chunks:
            body=self.chunks[b'DIDX'][1]
            if len(body)%12:raise ValueError('Truncated Wwise media index')
            for at in range(0,len(body),12):
                identity,offset,size=struct.unpack_from('<III',body,at)
                if identity in self.media:raise ValueError('Duplicate Wwise media identity')
                self.media[identity]=(offset,size)

    def direct_clip(self,event):
        node=self.objects.get(event)
        if not node or node['type']!=4:raise ValueError('Missing Wwise event')
        body=node['body']
        if len(body)<4:raise ValueError('Truncated Wwise event')
        count=struct.unpack_from('<I',body)[0]
        if count>1000 or len(body)!=4+4*count:raise ValueError('Invalid Wwise event action table')
        clips=[];other=[]
        for index in range(count):
            identity=struct.unpack_from('<I',body,4+index*4)[0];action=self.objects.get(identity)
            if not action or action['type']!=3 or len(action['body'])<8:raise ValueError('Missing or truncated Wwise action')
            payload=action['body'];scope,command=payload[:2]
            if (scope,command)!=(3,4):
                other.append(dict(id=identity,scope=scope,command=command));continue
            target=struct.unpack_from('<I',payload,2)[0];sound=self.objects.get(target)
            if not sound or sound['type']!=2 or len(sound['body'])<16:
                raise ValueError('Unsupported Wwise play target; direct sound required')
            plugin,stream,media=struct.unpack_from('<III',sound['body'])
            if plugin!=0x00040001 or stream!=0:raise ValueError('Unsupported Wwise sound source')
            clips.append(dict(action=identity,sound=target,media=media))
        if len(clips)!=1:raise ValueError('Wwise event is not a single direct embedded clip')
        return dict(event=event,**clips[0],otherActions=other)

    def media_bytes(self,identity):
        if identity not in self.media or b'DATA' not in self.chunks:raise ValueError('Missing embedded Wwise media')
        offset,size=self.media[identity];body=self.chunks[b'DATA'][1]
        if not size or offset+size>len(body):raise ValueError('Invalid Wwise media bounds')
        return body[offset:offset+size]
