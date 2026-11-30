"""Extract matched Race/Follow samples from the delivered comparison films."""
import io, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT=Path(__file__).resolve().parents[3]/'public/s-pixel-lab/reference-v1/evidence'
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
rows=[]
for count in [1,18,50]:
 for seconds,view in [(1.5,'Race'),(4.5,'Follow')]:
  png=subprocess.check_output(['ffmpeg','-loglevel','error','-ss',str(seconds),'-i',str(OUT/f'ridge-{count}-comparison.mp4'),'-frames:v','1','-f','image2pipe','-vcodec','png','-'])
  rows.append((count,view,Image.open(io.BytesIO(png)).convert('RGB')))
w,h=rows[0][2].size
plate=Image.new('RGB',(w,(h+52)*len(rows)),'#17242c')
d=ImageDraw.Draw(plate)
for row,(count,view,im) in enumerate(rows):
 y=row*(h+52)
 d.text((16,y+8),f'Ridge Oval  {count}体  /  {view}  /  左 v5.1 · 右 R1',font=ImageFont.truetype(font,26),fill='white')
 plate.paste(im,(0,y+52))
plate.save(OUT/'ridge-overview.png',optimize=True)
