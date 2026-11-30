"""Arrange unretouched runtime captures; use one reference scale for all views."""
import gzip,json,subprocess
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[3];OUT=ROOT/'public/s-pixel-lab/reference-v1/evidence'
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';INK='#17242c';MUTED='#a8c8c2'
VERSIONS=['v4.1','v5','v5.1','reference-v1']
VIEWS=[('side','側面',(66,70,750,505)),('front','正面',(787,107,930,505)),('rear','背面',(978,107,1110,505)),('quarter','斜め45°',(1138,87,1430,505))]
def text(im,xy,s,size=22,fill='white'):ImageDraw.Draw(im).text(xy,s,font=ImageFont.truetype(FONT,size),fill=fill)
def shot(v,view,method='surface'):return Image.open(OUT/f'{v}-{method}-{view}.png').convert('RGB')
ref=Image.open(ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png').convert('RGB')
im=Image.new('RGB',(2560,2250),INK)
text(im,(24,10),'S型 R1  /  原画・v4.1・v5・v5.1・新候補  同条件比較',34)
text(im,(24,60),'全レンダー 640 × 400・倍率1・同じシェーダー  /  原画は全方向一律 2/3 倍（個別フィットなし）',23,MUTED)
for i,(view,label,crop) in enumerate(VIEWS):
 x=i*640;text(im,(x+14,104),label,26)
 tile=ref.crop(crop);tile=tile.resize((round(tile.width*2/3),round(tile.height*2/3)),Image.Resampling.LANCZOS)
 # The source floor y=502 and rendered floor y=345 share a baseline.
 im.paste(tile,(x+(640-tile.width)//2,160+345-round((502-crop[1])*2/3)))
 for j,v in enumerate(VERSIONS):
  y=520+j*430;text(im,(x+14,y),v+['  旧原本','  厚み追加版','  出発原本','  新しい断面設計'][j],21);im.paste(shot(v,view),(x,y+30))
im.save(OUT/'comparison.png',optimize=True)
im=Image.new('RGB',(2560,1790),INK)
text(im,(20,8),'128層原本  /  同倍率・同視点・占有セルの直接描画',28)
for i,(view,label,_) in enumerate(VIEWS):
 for j,v in enumerate(VERSIONS):
  x=i*640;y=65+j*430;text(im,(x+12,y),v+'  '+label,22);im.paste(shot(v,view,'stack'),(x,y+30))
im.save(OUT/'voxel-comparison.png',optimize=True)
if not (OUT/'gait/reference-v1-quarter-23.png').exists():
 print('Static plates written; gait not yet captured');raise SystemExit(0)
im=Image.new('RGB',(1920,3480),INK)
for pose in range(24):
 x=pose%6*320;y=pose//6*870;text(im,(x+8,y+4),f'{pose+1:02d}/24   上から v4.1 / v5 / v5.1 / R1',16)
 for j,v in enumerate(VERSIONS):
  a=Image.open(OUT/'gait'/f'{v}-quarter-{pose:02}.png').convert('RGB').resize((320,200),Image.Resampling.NEAREST);im.paste(a,(x,y+32+j*205))
im.save(OUT/'gait-24.png',optimize=True)
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','2560x448','-r','100/3','-i','-',
 '-an','-c:v','libx264','-threads','2','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'gait-comparison.mp4')],stdin=subprocess.PIPE)
for view,label,_ in VIEWS:
 for loop in range(4):
  for pose in range(24):
   im=Image.new('RGB',(2560,448),INK)
   for i,v in enumerate(VERSIONS):
    text(im,(i*640+14,8),f'{v}  {label}  {pose+1:02d}/24  周期0.72秒',21);im.paste(Image.open(OUT/'gait'/f'{v}-{view}-{pose:02}.png').convert('RGB'),(i*640,48))
   ff.stdin.write(im.tobytes())
ff.stdin.close();assert ff.wait()==0
roots=[ROOT/'public/s-pixel-lab'/v/'assets/voxels' for v in ['v3','v5','v5.1','reference-v1']]
meta=json.loads((roots[-1]/'index.json').read_text());pal=np.array([tuple(bytes.fromhex(c[1:])) for c in meta['palette']],np.uint8)
vols=[np.frombuffer(gzip.decompress((p/'idle.u8.gz').read_bytes()),np.uint8).reshape(meta['shape']) for p in roots]
im=Image.new('RGB',(1920,1020),INK)
text(im,(20,10),'水平断面  /  v4.1 → v5 → v5.1 → R1 → v5.1からの占有差分',29)
text(im,(20,55),'差分：追加=緑 / 除去=赤 / 共通=灰  ·  陰影を含まない実セル',18,MUTED)
for j,y in enumerate([72,64,56,44,24,4]):
 top=105+j*148;text(im,(14,top),f'y={y:03}  高さ {y*3.625:.1f}',16)
 a,b,c,d=[v[y] for v in vols];diff=np.zeros((*c.shape,3),np.uint8)
 diff[(c>0)&(d>0)]=[100,115,125];diff[(c==0)&(d>0)]=[93,230,166];diff[(c>0)&(d==0)]=[255,110,110]
 for i,array in enumerate([pal[a],pal[b],pal[c],pal[d],diff]):im.paste(Image.fromarray(array).resize((368,78),Image.Resampling.NEAREST),(14+i*378,top+31))
im.save(OUT/'sections.png',optimize=True)
print('Five-row comparison, 24 poses, motion film and source sections written')
