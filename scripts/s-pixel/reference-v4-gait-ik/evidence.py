"""Arrange images from the existing pixel renderer without rescaling either model."""
import json
import hashlib
import subprocess
import tempfile
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
from build import E

capture=json.loads((E/'capture.json').read_text())
validation=json.loads((E/'validation.json').read_text())
paths={(r['id'],r['view'],r['frame']):E/r['file'] for r in capture['rows']}
for r in capture['rows']:
    assert hashlib.sha256((E/r['file']).read_bytes()).hexdigest()==r['sha256']
assert len(paths)==288
BG='#111d29'
WHITE='#f3f7fa'
DIM='#adbed0'
GREEN='#80e2c5'
GOLD='#ffc884'
NAMES={'r1':'R1　既存の走行','prev':'R4　前回の走行','ik':'R4　骨長固定の候補'}

@lru_cache(None)
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',size)

def label(page,x,y,text,size=20,color=WHITE):
    ImageDraw.Draw(page).text((x,y),text,font=font(size),fill=color)

@lru_cache(288)
def source(version,view,f):
    return Image.open(paths[version,view,f]).convert('RGB')

def movie_frame(f,left):
    page=Image.new('RGB',(1600,880),BG)
    for col,v in enumerate([left,'ik']):
        x=col*800
        label(page,x+24,11,NAMES[v],26,GREEN if col else WHITE)
        for view,box,dx,dy,t in [
            ('side',(48,24,592,374),0,64,'側面'),
            ('front',(192,24,448,374),544,64,'正面'),
            ('quarter',(48,24,592,374),0,420,'斜め45°'),
            ('rear',(192,24,448,374),544,420,'背面')]:
            im=source(v,view,f)
            l,u,r,b=im.getbbox()
            assert l>=box[0] and u>=box[1] and r<=box[2] and b<=box[3]
            page.paste(im.crop(box),(x+dx,dy))
            label(page,x+dx+12,dy+4,t,17,DIM)
        d=ImageDraw.Draw(page)
        d.line((x+544,64,x+544,770),fill=BG,width=2)
    d.line((800,0,800,770),fill='#374d5d',width=3)
    label(page,24,783,f'姿勢  {f:02d} / 23',24)
    contacts=[label_ for n,label_ in [('nearF','手前前脚'),('farF','奥側前脚'),('nearH','手前後脚'),('farH','奥側後脚')] if validation['poses'][f]['chains'][n]['contact']]
    label(page,365,787,'接地指定　'+(' ／ '.join(contacts) or 'なし'),20,DIM)
    label(page,1110,787,'S 型　/　同一周期・同一倍率・同一視点',20,DIM)
    for i in range(24):
        d.rectangle((24+65*i,837,82+65*i,848),fill=GREEN if f==i else '#344759')
    return page

def sheets():
    for view in ['side','quarter','front','rear']:
        narrow=view in ('front','rear')
        box=(240,30,400,370) if narrow else (60,30,580,370)
        w=box[2]-box[0]
        page=Image.new('RGB',(w*4,6*204),BG)
        for f in range(24):
            x=f%4*w
            y=f//4*204
            label(page,x+6,y+1,f'{f:02d}   R4',16)
            label(page,x+w//2+5,y+1,'修正候補',16,GREEN)
            for c,version in enumerate(['prev','ik']):
                tile=source(version,view,f).crop(box)
                page.paste(tile.resize((w//2,170),Image.Resampling.NEAREST),(x+c*w//2,y+30))
        page.save(E/f'cycle-{view}.png')

def details():
    specs=[
      (0,'quarter',(210,169,387,348),'前脚の折り返し','胸の下で重なっていた前脚を確認。斜めからは手前側と奥側が部分的に重なる。'),
      (6,'side',(343,194,564,359),'離地直後の後足','非接地の奥側後足。最下層の占有は28セルから0セルへ。手前側後足は接地中。'),
      (8,'side',(360,110,574,357),'奥側後脚と骨盤','奥側後脚の下腿は2.039倍から1.000倍へ。骨盤の上端が背中から突き出しにくくなった。'),
      (12,'side',(349,108,570,358),'手前側後脚の伸び','手前側後脚の下腿は2.009倍から1.000倍へ。足先の水平位置と接地指定は同じ。'),
      (18,'quarter',(285,128,495,348),'膝から下の折り返し','手前側後脚の折れが緩和。膝から足首へ向かう角の硬さは残る。'),
      (8,'quarter',(209,112,457,268),'肩甲部・胸内側・大腿付け根','胸の凹面と骨盤上端のつながりを比較。肩から上腕への白い面はまだ急に細くなる。')]
    for f,view,box,title,note in specs:
        scale=3
        w=(box[2]-box[0])*scale
        h=(box[3]-box[1])*scale
        page=Image.new('RGB',(2*w+60,h+160),BG)
        label(page,20,10,f'{f:02d}    {title}',27)
        label(page,20,55,note,17,DIM)
        for c,v in enumerate(['prev','ik']):
            x=20+(w+20)*c
            label(page,x,93,NAMES[v],20,GREEN if c else WHITE)
            page.paste(source(v,view,f).crop(box).resize((w,h),Image.Resampling.NEAREST),(x,132))
        page.save(E/f'pose-{f:02d}-{view}.png')
    page=Image.new('RGB',(1250,860),BG)
    label(page,20,10,'17 → 18    手前の前脚を伸ばす区間',26)
    label(page,20,54,'上段は前回、下段は修正候補。修正後も17から18で肘の角度が約28°変わり、側面で両脚が重なる。',18,DIM)
    for c,f in enumerate((17,18,19)):
        for row,v in enumerate(('prev','ik')):
            x=20+c*410
            y=98+row*380
            label(page,x,y,f'{f:02d}    '+NAMES[v],18,GREEN if row else WHITE)
            tile=source(v,'side',f).crop((191,193,387,356))
            page.paste(tile.resize((392,326),Image.Resampling.NEAREST),(x,y+34))
    page.save(E/'foreleg-17-19.png')

def movies():
    results=[]
    with tempfile.TemporaryDirectory() as td:
        for left in ['prev','r1']:
            for f in range(24):
                movie_frame(f,left).save(Path(td)/f'{f:02d}.png')
            for slow in ([False,True] if left=='prev' else [False]):
                name=('r4' if left=='prev' else 'r1')+'-vs-ik'+('-slow' if slow else '')+'.mp4'
                dest=E/name
                subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','50/3' if slow else '100/3',
                    '-loop','1','-i',td+'/%02d.png','-frames:v','240','-an','-c:v','libx264',
                    '-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
                info=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_entries',
                     'stream=width,height,nb_read_frames,avg_frame_rate,duration','-of','json',str(dest)]))['streams'][0]
                assert int(info['nb_read_frames'])==240 and abs(float(info['duration'])-(14.4 if slow else 7.2))<.001
                subprocess.run(['ffmpeg','-xerror','-v','error','-i',str(dest),'-f','null','-'],check=True)
                results.append(dict(file=name,sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),cycles=10,**info))
                print(name,flush=True)
    (E/'movies.json').write_text(json.dumps(results,indent=2)+'\n')

if __name__=='__main__':
    sheets()
    details()
    movie_frame(8,'prev').save(E/'comparison.png')
    movies()
