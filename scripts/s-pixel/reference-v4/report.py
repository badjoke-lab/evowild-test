"""Arrange unchanged static renders, source crops and exact voxel sections."""
import gzip,json,math
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[3];LAB=ROOT/'public/s-pixel-lab';OUT=LAB/'reference-v4/evidence'
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';BG='#17242c';MUTED='#b6cbc9'
SCALE=400/(2*293) # The unchanged renderer's orthographic extent at 640 x 400.
SPEC=json.loads(Path(__file__).with_name('anatomy.json').read_text())
REF=Image.open(ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png').convert('RGB')
def text(im,xy,s,size=22,fill='white'):ImageDraw.Draw(im).text(xy,s,font=ImageFont.truetype(FONT,size),fill=fill)
def shot(v,view,method='surface'):return Image.open(OUT/f'reference-v{v}-{method}-{view}.png').convert('RGB')
def center(im,tile,box):
 x,y,w,h=box;im.paste(tile,(x+(w-tile.width)//2,y+(h-tile.height)//2))
def scaled_reference(crop,factor):
 tile=REF.crop(crop);return tile.resize((round(tile.width*factor),round(tile.height*factor)),Image.Resampling.LANCZOS)
views=[('side','側面',(66,70,750,505)),('front','正面',(787,107,930,505)),('rear','背面',(978,107,1110,505)),('quarter','斜め45°',(1138,87,1430,505))]
im=Image.new('RGB',(2560,2380),BG)
text(im,(20,8),'S型 R4 · 静止1体  /  最上位原画・R1・R2・R3・R4',32)
text(im,(20,57),'全レンダー 640 × 400、倍率1、同一シェーダー・カメラ  /  原画は全方向一律 400/586 倍',22,MUTED)
for i,(view,label,crop) in enumerate(views):
 x=i*640;text(im,(x+12,105),label,26)
 tile=scaled_reference(crop,SCALE)
 im.paste(tile,(x+(640-tile.width)//2,150+round(200+(502-288)*SCALE)-round((502-crop[1])*SCALE)))
 for j,v in enumerate([1,2,3,4]):
  y=570+j*445;text(im,(x+12,y),'R'+str(v)+[' · 輪郭整理',' · 厚み・接続',' · 入力原本',' · 肩上端・胸内側・骨盤'][v-1],23);im.paste(shot(v,view),(x,y+34))
im.save(OUT/'comparison.png',optimize=True)

# Source-registered side regions. Every row uses the same physical crop and
# the same 3x enlargement for R1, R2, R3 and R4; no local stretching or repainting.
parts=[('肩上端',(245,205,380,290)),('胸内側',(303,254,405,327)),('骨盤外側〜大腿付け根',(470,210,573,305)),('前脚上腕〜肘',(280,279,390,422))]
im=Image.new('RGB',(2400,4*435+90),BG)
text(im,(16,10),'側面の部位拡大  /  左から：原画 · R1 · R2 · R3 · R4',27)
text(im,(16,52),'同じ部位を原画座標から指定。レンダーは元の撮影画像を3倍に拡大。',19,MUTED)
for row,(name,box) in enumerate(parts):
 y=90+row*435;text(im,(14,y),name,24)
 center(im,scaled_reference(box,SCALE*3),(0,y+44,480,380))
 a,b,c,d=box;crop=tuple(round(v) for v in (320+(a-385)*SCALE,200+(b-288)*SCALE,320+(c-385)*SCALE,200+(d-288)*SCALE))
 for col,v in enumerate([1,2,3,4],1):
  tile=shot(v,'side').crop(crop);tile=tile.resize((tile.width*3,tile.height*3),Image.Resampling.NEAREST)
  center(im,tile,(col*480,y+44,480,380))
im.save(OUT/'detail-side.png',optimize=True)

quarters=[('肩上端',(1200,228,1320,315),(252,142,367,215)),('胸内側',(1236,271,1320,354),(304,182,374,247)),('骨盤外側〜大腿付け根',(1288,239,1388,339),(350,129,446,230)),('前脚上腕〜肘',(1200,290,1290,432),(238,200,340,298))]
im=Image.new('RGB',(2700,4*440+100),BG)
text(im,(16,10),'斜め45°の部位拡大  /  左から：原画 · R1 · R2 · R3 · R4',28)
text(im,(16,54),'R1/R2/R3/R4は同じ画像領域を3倍。原画も同じ一律倍率。手描き斜め図との投影差は残る。',20,MUTED)
for row,(name,refbox,crop) in enumerate(quarters):
 y=100+row*440;text(im,(16,y),name,24);center(im,scaled_reference(refbox,SCALE*3),(0,y+40,540,390))
 for col,v in enumerate([1,2,3,4],1):
  tile=shot(v,'quarter').crop(crop);tile=tile.resize((tile.width*3,tile.height*3),Image.Resampling.NEAREST)
  center(im,tile,(col*540,y+40,540,390))
im.save(OUT/'detail-quarter.png',optimize=True)

meta=json.loads((LAB/'reference-v4/assets/voxels/index.json').read_text())
pal=np.array([tuple(bytes.fromhex(c[1:])) for c in meta['palette']],np.uint8)
vols=[np.frombuffer(gzip.decompress((LAB/f'reference-v{v}/assets/voxels/idle.u8.gz').read_bytes()),np.uint8).reshape(meta['shape']) for v in [3,4]]
def change(a,b):
 d=np.zeros((*a.shape,3),np.uint8);d[(a>0)&(b>0)]=[103,117,130];d[(a==0)&(b>0)]=[87,222,162];d[(a>0)&(b==0)]=[255,113,113];return d
rows=[]
im=Image.new('RGB',(1140,len(SPEC['sections']['transverseX'])*290+100),BG)
text(im,(16,8),'横断面  /  R3 → R4 → 占有差分',28)
text(im,(16,52),'緑：追加 / 赤：除去 / 灰：共通  ·  断面の色と輪郭は実セルそのもの',20,MUTED)
for row,x in enumerate(SPEC['sections']['transverseX']):
 ix=round((x+35)/3-.5);actual=-35+(ix+.5)*3;y=100+row*290
 a,b=[v[24:88,:,ix][::-1,:] for v in vols]
 for col,data in enumerate([pal[a],pal[b],change(a,b)]):
  text(im,(col*380+16,y),f'x={actual:.1f} / 列 {ix:03}  '+['R3','R4','占有差分'][col],20)
  tile=Image.fromarray(data).resize((240,256),Image.Resampling.NEAREST);center(im,tile,(col*380,y+30,380,256))
 rows.append({'plane':'x','requestedPNG':x,'actualPNG':actual,'index':ix,'yIndexRange':[24,88],
  'before':int((a>0).sum()),'after':int((b>0).sum()),'added':int(((a==0)&(b>0)).sum()),'removed':int(((a>0)&(b==0)).sum())})
im.save(OUT/'sections-transverse.png',optimize=True)
im=Image.new('RGB',(1800,len(SPEC['sections']['horizontalY'])*185+100),BG)
text(im,(16,8),'水平断面  /  R3 → R4 → 占有差分',28)
text(im,(16,52),'全長を同じ倍率で表示。頭冠・尾・足先のセルはR3から保持。',20,MUTED)
for row,y in enumerate(SPEC['sections']['horizontalY']):
 iy=round((502-y)/3.625-.5);actual=502-(iy+.5)*3.625;top=100+row*185
 a,b=[v[iy] for v in vols]
 for col,data in enumerate([pal[a],pal[b],change(a,b)]):
  text(im,(col*600+16,top),f'原画 y={actual:.2f} / 層 {iy:03}  '+['R3','R4','占有差分'][col],20)
  center(im,Image.fromarray(data).resize((566,120),Image.Resampling.NEAREST),(col*600,top+42,600,120))
 rows.append({'plane':'y','requestedPNG':y,'actualPNG':actual,'index':iy,
  'before':int((a>0).sum()),'after':int((b>0).sum()),'added':int(((a==0)&(b>0)).sum()),'removed':int(((a>0)&(b==0)).sum())})
im.save(OUT/'sections-horizontal.png',optimize=True)
(OUT/'section-changes.json').write_text(json.dumps({'sourceShape':meta['shape'],'patchDefinition':'scripts/s-pixel/reference-v4/anatomy.json','sections':rows},indent=2)+'\n')
im=Image.new('RGB',(2560,1830),BG);text(im,(18,10),'128層原本の直接描画  /  上から：R1 · R2 · R3 · R4',30)
for i,(view,label,_) in enumerate(views):
 for j,v in enumerate([1,2,3,4]):
  y=65+j*440;text(im,(i*640+12,y),f'R{v}  {label}',23);im.paste(shot(v,view,'stack'),(i*640,y+30))
im.save(OUT/'voxel-comparison.png',optimize=True)
print('Reference/R1/R2/R3/R4 comparison, side and quarter enlargements, source sections written')
