"""Lay out unretouched renderer captures; encode exact 24-pose loops, no interpolation."""
import json,math,subprocess,tempfile,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from generate import ROOT,OUT
from r2_sections import rig
E=OUT/'evidence';F=E/'frames'
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BG=(18,25,35);FG=(229,236,246);MUTED=(166,186,208)
VIEWS={'side':('側面',0,0),'front':('正面',-90,0),'rear':('背面',90,0),'quarter':('斜め45°',-45,13)}
def text(im,xy,s,size=20,fill=FG):ImageDraw.Draw(im).text(xy,s,font=ImageFont.truetype(FONT,size),fill=fill)
def capture(version,view,f,method='surface'):
 return Image.open(F/f'{version}-{method}-{view}-{f:02d}.png').convert('RGB')
def pair(view,f):
 im=Image.new('RGB',(1280,448),BG)
 text(im,(16,8),f'R1  |  {VIEWS[view][0]}  |  姿勢 {f:02d}/23')
 text(im,(656,8),f'R4  |  {VIEWS[view][0]}  |  姿勢 {f:02d}/23  |  独立実験・採用未判定')
 im.paste(capture('reference-v1',view,f),(0,48));im.paste(capture('reference-v4-gait',view,f),(640,48))
 return im
def project(pt,z,view):
 _,yaw,tilt=VIEWS[view];a=math.radians(yaw);b=math.radians(tilt)
 p=np.array([pt[0]-385,288-pt[1],z*1.32]);right=[math.cos(a),0,-math.sin(a)];up=[-math.sin(a)*math.sin(b),math.cos(b),-math.cos(a)*math.sin(b)]
 return np.array([320+np.dot(p,right)*400/586,200-np.dot(p,up)*400/586])
def jointpoints(f,chain,view):
 maps,_=rig.rig(f);fam=chain[-1];sign=1 if chain.startswith('near') else -1;zs=[23,22,20,18] if fam=='F' else [25,29,35,40]
 pts=[rig.transform(maps[chain+'0'],rig.BONES[fam][0])]+[rig.transform(maps[chain+str(j)],rig.BONES[fam][j+1]) for j in range(3)]
 return [project(p,z*sign,view) for p,z in zip(pts,zs)]
def crop_for(pts,pad=24):
 ps=np.array(pts);lo=np.floor(ps.min(0)-pad).astype(int);hi=np.ceil(ps.max(0)+pad).astype(int)
 return tuple(np.r_[lo,hi].tolist())
issues=[
 ('issue-08-far-hind',8,'side','farH','奥側後脚の下腿が静止長の2.039倍。R1と共通のリグ到達範囲超過。'),
 ('issue-12-near-hind',12,'side','nearH','手前側後脚の下腿が静止長の2.009倍。膝下が伸び切り、張りを失う。'),
 ('issue-00-folded-foreleg',0,'quarter','farF','奥側前脚が胸の下で強く折れる。分離は修正済みだが関節の見分けは弱い。'),
 ('issue-18-folded-hindleg',18,'quarter','nearH','手前側後脚の膝下が約153°折り返す。脚同士の重なりで関節を読み取りにくい。'),
 ('issue-08-pelvis-root',8,'quarter','nearH','骨盤上端が背中から強く突き出す。セルは連結するが、付け根の稜線は硬い。'),
 ('issue-06-foot-contact',6,'side','farH','非接地指定の奥側後足に最下層28セルが残る。R1と同じ足形・足首回転に由来。')]
issue_records=[]
for name,f,view,chain,desc in issues:
 pts=jointpoints(f,chain,view)
 if name=='issue-08-pelvis-root':pts=pts[:2]
 box=crop_for(pts,48 if name=='issue-08-pelvis-root' else 24);w,h=box[2]-box[0],box[3]-box[1];scale=3
 im=Image.new('RGB',(max(1280,w*scale*2),520+h*scale),BG)
 text(im,(16,8),f'問題姿勢 {f:02d}  /  {VIEWS[view][0]}  /  {chain}',24);text(im,(16,44),desc,18)
 im.paste(pair(view,f),(0,76))
 for col,version in enumerate(['reference-v1','reference-v4-gait']):
  tile=capture(version,view,f).crop(box).resize((w*scale,h*scale),Image.Resampling.NEAREST)
  panel=max(640,w*scale);x=col*panel+(panel-w*scale)//2;im.paste(tile,(x,520))
  # Joint markers are diagnostic overlays, separately identified in the legend.
  d=ImageDraw.Draw(im);p=[(x+(v[0]-box[0])*scale,520+(v[1]-box[1])*scale) for v in pts]
  d.line(p,fill=(255,173,83),width=2)
  for j,(px,py) in enumerate(p):d.ellipse((px-4,py-4,px+4,py+4),outline=(255,173,83),width=2);text(im,(px+5,py-17),str(j),14,(255,173,83))
 text(im,(16,490),'下段：同じ画素範囲を3倍最近傍拡大。橙線・番号は既存リグの関節位置。',16,MUTED)
 im.save(E/(name+'.png'));issue_records.append({'file':name+'.png','frame':f,'view':view,'chain':chain,'cropXYXY':box,'scale':scale,'jointOverlay':True,'finding':desc})
# All 24 poses remain inspectable as still images, not selected highlights only.
for view in VIEWS:
 sheet=Image.new('RGB',(2560,1344),BG)
 for f in range(24):sheet.paste(pair(view,f).resize((640,224),Image.Resampling.NEAREST),((f%4)*640,(f//4)*224))
 sheet.save(E/f'contact-sheet-{view}.png')
# Closeups of the moving authored body sections at six evenly spaced phases.
continuity=[]
for area in ['shoulder-chest','pelvis-thigh']:
 im=Image.new('RGB',(1920,840),BG)
 text(im,(16,8),'肩甲部・胸内側' if area=='shoulder-chest' else '骨盤外側・大腿付け根',26)
 text(im,(16,48),'各枠 左R1 / 右R4。斜め45°、同じ画素範囲を2倍最近傍拡大。',18,MUTED)
 for k,f in enumerate([0,4,8,12,16,20]):
  maps,_=rig.rig(f);name='nearShoulder' if area=='shoulder-chest' else 'nearHip';center=[330,277] if area=='shoulder-chest' else [552,281]
  p=project(rig.transform(maps[name],center),35,'quarter');box=(int(p[0]-80),int(p[1]-68),int(p[0]+80),int(p[1]+68))
  x=(k%3)*640;y=100+(k//3)*370
  text(im,(x+12,y),f'姿勢 {f:02d}  |  R1',18);text(im,(x+332,y),f'姿勢 {f:02d}  |  R4',18)
  for col,version in enumerate(['reference-v1','reference-v4-gait']):
   im.paste(capture(version,'quarter',f).crop(box).resize((320,272),Image.Resampling.NEAREST),(x+col*320,y+34))
   # Under each surface image, show the same source at 128 layers for frames
   # already captured. No hidden changes to the surface shader are involved.
  continuity.append({'area':area,'frame':f,'view':'quarter','cropXYXY':box,'scale':2})
  text(im,(x+12,y+320),'白い面・溝・付け根の重なりを周期内で比較',16,MUTED)
 # Trim unused row padding, keeping panels readable at native pixel scale.
 im.save(E/f'continuity-{area}.png')
(E/'media-layout.json').write_text(json.dumps({'issues':issue_records,'continuity':continuity,'capturePixels':'unchanged; labels, crop and nearest-neighbour enlargement only','video':'24 discrete source poses, no optical flow/interpolation'},indent=2,ensure_ascii=False)+'\n')
if '--stills-only' in sys.argv:raise SystemExit
with tempfile.TemporaryDirectory(prefix='r4-gait-video-') as td:
 tmp=Path(td)
 for view in [*VIEWS,'four-directions']:
  seq=tmp/view;seq.mkdir()
  for f in range(24):
   if view=='four-directions':
    im=Image.new('RGB',(1280,1792),BG)
    for row,v in enumerate(VIEWS):im.paste(pair(v,f),(0,row*448))
   else:im=pair(view,f)
   im.save(seq/f'{f:02d}.png')
  for speed in ([1,.5] if view=='four-directions' else [1]):
   dest=E/f"r1-r4-{view}{'-half-speed' if speed==.5 else ''}.mp4"
   subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-framerate','100/3' if speed==1 else '50/3','-loop','1','-i',str(seq/'%02d.png'),'-t',str(8.64/speed),'-an','-c:v','libx264','-crf','18','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
   print(dest.name,flush=True)
