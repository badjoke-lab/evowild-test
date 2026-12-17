import json, math,sys
from pathlib import Path
def point(p): return list(map(int,p.split(',')))
def parse(p):
    frames=[]
    for l in Path(f'marks{p}.txt').read_text().splitlines():
        if l.startswith('#') or not l.strip():continue
        n,g,h,s,head,neck,*limbs=l.split(); g=int(g); h,s,head,neck=map(point,[h,s,head,neck]); L=math.dist(h,s)
        f={"frame":int(n),"timeSeconds":None,"trunk":{"lengthPx":L,"groundY":g,"hipX":h[0],"hipY":h[1],"shoulderX":s[0],"shoulderY":s[1],"pitchDeg":math.degrees(math.atan2(h[1]-s[1],s[0]-h[0])),"hipHeightNorm":(g-h[1])/L,"shoulderHeightNorm":(g-s[1])/L}, "landmarksPx":{"hip":h,"shoulder":s,"head":head,"neck":neck}, "paws":{}}
        for k,token in zip(['nearF','farF','nearH','farH'],limbs):
            x,y=point(token[:-1]); f['paws'][k]={"xNorm":(x-h[0])/L,"yNorm":(g-y)/L,"contact":{'+':True,'o':False,'?':None}[token[-1]],"status": "visual-identity-hypothesis", "imagePx":[x,y]}
        f['flight']=all(x['contact'] is False for x in f['paws'].values()) if not any(x['contact'] is None for x in f['paws'].values()) else None
        frames.append(f)
    return {"plate":int(p),"sourceCanvasWidthPx":1200,"timingBasis":"ordered photographs; no per-frame time inferred here","normalization":"x from hip forward / projected hip-to-shoulder length; y from local estimated ground up / same length; not world coordinates","frames":frames}
if __name__=='__main__':
 for p in sys.argv[1:]:
    Path(f'{p}-track.json').write_text(json.dumps(parse(p),ensure_ascii=False,indent=2)+'\n')
