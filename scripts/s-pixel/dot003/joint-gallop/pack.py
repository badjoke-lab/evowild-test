import gzip,json,os
from pathlib import Path
import numpy as np
from PIL import Image
p=Path(__file__).resolve().parents[4]/'public/s-pixel-lab/dot003/joint-gallop'
source=p
p=Path(os.environ.get('EVO_OUT',p))
old=json.loads((source/'../../reference-v4-gait-ik2/assets/manifest.json').read_text())
data=json.loads((p/'poses/index.json').read_text())
o=p/'assets/stack-128'; o.mkdir(parents=True,exist_ok=True)
pal=[int(c.lstrip('#'),16) for c in old['palette']]
old['poses']=[]
for row in data['poses']:
 v=np.frombuffer(gzip.decompress((p/'poses'/row['file']).read_bytes()),dtype='u1').reshape(data['shape'])
 coords=[];u=b=line=0
 for layer in v:
  z,x=np.nonzero(layer)
  left,top,w,h=(int(x.min()),int(z.min()),int(np.ptp(x)+1),int(np.ptp(z)+1)) if len(x) else (0,0,0,0)
  if u+w>1024:u=0;b+=line;line=0
  coords.append([left,top,w,h,u,b]);u+=w;line=max(line,h)
 atlas=np.zeros((b+line,1024),'u1')
 for layer,(x,z,w,h,u,b) in zip(v,coords):atlas[b:b+h,u:u+w]=layer[z:z+h,x:x+w]
 image=Image.fromarray(atlas).convert('P');image.putpalette([val for color in pal for val in [(color>>16)&255,(color>>8)&255,color&255]])
 image.save(o/(row['name']+'.png'),transparency=0,optimize=True)
 old['poses'].append({'name':row['name'],'feet':row['feet'],'stacks':{'128':coords}})
(p/'assets/manifest.json').write_text(json.dumps(old,separators=(',',':'))+'\n')
