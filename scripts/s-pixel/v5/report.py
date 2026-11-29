"""Compose unretouched runtime captures, reference crops, and source sections."""
import gzip
import json
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'public/s-pixel-lab/v5/evidence'
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
INK='#17242c';PAPER='#e4eae8';MUTED='#a8c8c2'
def text(im,xy,s,size=22,fill='white'):
 ImageDraw.Draw(im).text(xy,s,font=ImageFont.truetype(FONT,size),fill=fill)
def shot(v,view,method='surface'):
 return Image.open(OUT/f'{v}-{method}-{view}.png').convert('RGB')
views=[('side','側面',(66,70,750,508)),('front','正面',(787,107,930,506)),
       ('rear','背面',(978,107,1110,506)),('quarter','斜め45°',(1138,87,1430,504))]
ref=Image.open(ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png').convert('RGB')
im=Image.new('RGB',(2560,1390),INK)
text(im,(24,12),'S型 造形比較  /  同倍率・同視点・同じピクセル描画',34)
text(im,(24,62),'基準PNG → 旧v4.1 → 候補v5  ·  表面は同じ単一サンプル・同じシェーダー  ·  各レンダー 640 × 400 px',22,MUTED)
for i,(view,label,crop) in enumerate(views):
 x=i*640;text(im,(x+14,103),label,26)
 panel=ref.crop(crop);panel.thumbnail((610,350),Image.Resampling.LANCZOS)
 im.paste(panel,(x+(640-panel.width)//2,155+(350-panel.height)//2))
 for j,v in enumerate(['v4.1','v5']):
  y=520+j*430;im.paste(shot(v,view),(x,y+30));text(im,(x+14,y),v+('  旧原本' if j==0 else '  候補原本'),21)
im.save(OUT/'comparison.png',optimize=True)
im=Image.new('RGB',(2560,930),INK)
text(im,(20,8),'128層原本の直接比較  /  陰影・通常メッシュへの置換ではなくセル配置を変更',28)
for i,(view,label,_) in enumerate(views):
 for j,v in enumerate(['v4.1','v5']):
  x=i*640;y=65+j*430;text(im,(x+12,y),v+'  '+label,22);im.paste(shot(v,view,'stack'),(x,y+30))
im.save(OUT/'voxel-comparison.png',optimize=True)
# All 24 quarter-view poses, each old/candidate pair at identical half raster.
im=Image.new('RGB',(1920,1760),INK)
for pose in range(24):
 x=pose%6*320;y=pose//6*440;text(im,(x+8,y+4),f'{pose+1:02d} / 24  ·  旧 → 候補（上下）',17)
 for j,v in enumerate(['v4.1','v5']):
  a=Image.open(OUT/'gait'/f'{v}-quarter-{pose:02}.png').convert('RGB').resize((320,200),Image.Resampling.NEAREST)
  im.paste(a,(x,y+32+j*200))
im.save(OUT/'gait-24.png',optimize=True)
# Run the saved 24 samples at their unchanged 0.72-second period.
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1280x448','-r','100/3','-i','-',
 '-an','-c:v','libx264','-threads','2','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'gait-comparison.mp4')],stdin=subprocess.PIPE)
for view,label,_ in views:
 for loop in range(4):
  for pose in range(24):
   im=Image.new('RGB',(1280,448),INK)
   for i,v in enumerate(['v4.1','v5']):
    text(im,(i*640+14,8),f'{v}  {label}   {pose+1:02d}/24  ·  周期 0.72秒',21)
    im.paste(Image.open(OUT/'gait'/f'{v}-{view}-{pose:02}.png').convert('RGB'),(i*640,48))
   ff.stdin.write(im.tobytes())
ff.stdin.close();assert ff.wait()==0
# True source cross sections: aligned cells, no interpolation or inferred surface.
old=ROOT/'public/s-pixel-lab/v3/assets/voxels';new=OUT.parent/'assets/voxels'
meta=json.loads((new/'index.json').read_text());pal=np.array([tuple(bytes.fromhex(c[1:])) for c in meta['palette']],np.uint8)
vols=[np.frombuffer(gzip.decompress((p/'idle.u8.gz').read_bytes()),np.uint8).reshape(meta['shape']) for p in [old,new]]
im=Image.new('RGB',(1160,1020),INK)
text(im,(20,10),'水平断面と占有セル差分  /  旧 v4.1原本 → 候補 v5',29)
text(im,(20,55),'左：旧  中：候補  右：追加=緑 / 除去=赤 / 共通=灰  ·  セルを最近傍表示',18,MUTED)
for j,y in enumerate([72,64,56,44,24,4]):
 top=105+j*148;text(im,(14,top),f'y={y:03}  高さ {y*3.625:.1f}',16)
 a,b=[v[y] for v in vols]
 diff=np.zeros((*a.shape,3),np.uint8);diff[(a>0)&(b>0)]=[100,115,125];diff[(a==0)&(b>0)]=[93,230,166];diff[(a>0)&(b==0)]=[255,110,110]
 for i,array in enumerate([pal[a],pal[b],diff]):
  tile=Image.fromarray(array).resize((368,78),Image.Resampling.NEAREST);im.paste(tile,(14+i*382,top+31))
im.save(OUT/'sections.png',optimize=True)
print('Comparison plates, 24-pose film, and cell sections written')
