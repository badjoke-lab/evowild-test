from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[3]/'public/s-pixel-lab/reference-v1/evidence'
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
im=Image.new('RGB',(2560,6*440+70),'#17242c');d=ImageDraw.Draw(im)
d.text((20,10),'同条件LOD比較：左から v4.1 / v5 / v5.1 / R1',font=ImageFont.truetype(font,30),fill='white')
for i,scale in enumerate([.85,.5,.36,.26,.226,.18]):
 for j,v in enumerate(['v4.1','v5','v5.1','reference-v1']):
  x=j*640;y=70+i*440;d.text((x+15,y),f'{v}  倍率 {scale}',font=ImageFont.truetype(font,23),fill='white')
  im.paste(Image.open(root/f'lod-{i}-{v}.png').convert('RGB'),(x,y+36))
im.save(root/'lod-comparison.png',optimize=True)
