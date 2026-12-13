"""Arrange images from the existing pixel renderer without rescaling either model."""
import json
import hashlib
import subprocess
import tempfile
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
import numpy as np
E=Path(__file__).resolve().parents[3]/'public/s-pixel-lab/reference-v4-gait-ik2/evidence'

capture=json.loads((E/'capture.json').read_text())
validation=json.loads((E/'validation.json').read_text())
paths={(r['id'],r['view'],r['frame']):E/r['file'] for r in capture['rows']}
for r in capture['rows']:
    assert hashlib.sha256((E/r['file']).read_bytes()).hexdigest()==r['sha256']
assert len(paths)==192
BG='#111d29'
WHITE='#f3f7fa'
DIM='#adbed0'
GREEN='#80e2c5'
GOLD='#ffc884'
NAMES={'prev':'R4   IK1　旧候補','ik':'R4   IK2　前脚と足裏の修正候補'}

@lru_cache(None)
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',size)

def label(page,x,y,text,size=20,color=WHITE):
    ImageDraw.Draw(page).text((x,y),text,font=font(size),fill=color)

@lru_cache(192)
def source(version,view,f):
    return Image.open(paths[version,view,f]).convert('RGB')

def movie_frame(f):
    page=Image.new('RGB',(1600,880),BG)
    for col,v in enumerate(['prev','ik']):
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
            label(page,x+6,y+1,f'{f:02d}  IK1',16)
            label(page,x+w//2+5,y+1,'IK2',16,GREEN)
            for c,version in enumerate(['prev','ik']):
                tile=source(version,view,f).crop(box)
                page.paste(tile.resize((w//2,170),Image.Resampling.NEAREST),(x+c*w//2,y+30))
        page.save(E/f'cycle-{view}.png')

def details():
    for view,title,box in [
        ('side','側面',(190,131,370,358)),('front','正面',(246,131,394,358)),
        ('quarter','斜め45°',(198,131,378,358)),('rear','背面',(246,131,394,358)),
        ('shoulder','肩から肘の絞り　斜め45°',(246,146,360,266)),
        ('return','周期境界　側面',(195,131,375,358))]:
        zoom=3 if view=='shoulder' else 2
        w=(box[2]-box[0])*zoom
        h=(box[3]-box[1])*zoom
        page=Image.new('RGB',((w+6)*5+34,h*2+192),BG)
        frames=[22,23,0,1,2] if view=='return' else range(16,21)
        label(page,20,14,title,26)
        label(page,page.width-545,20,f'上段　IK1　　　下段　IK2　　　同一範囲を {zoom} 倍で表示',18,DIM)
        for col,f in enumerate(frames):
            x=20+col*(w+6)
            label(page,x+3,62,f'{f:02d}',23,GOLD if f in (17,18,23,0) else WHITE)
            a=validation['poses'][f]['chains']['nearF']
            camera={'shoulder':'quarter','return':'side'}.get(view,view)
            for r,v in enumerate(('prev','ik')):
                y=98+r*(h+41)
                tile=source(v,camera,f).crop(box)
                page.paste(tile.resize((w,h),Image.Resampling.NEAREST),(x,y))
                bend=a['turns' if r else 'oldTurns'][0]
                label(page,x+4,y+h+3,f'IK{r+1}　手前の肘  {bend:.2f}°',18,GREEN if r else WHITE)
        page.save(E/f'detail-{view}.png')


def silhouettes():
    report={}
    for view in ('side','front','rear','quarter'):
        pairs=[]
        for f in range(24):
            row={'frame':f,'to':(f+1)%24}
            for k,v in [('IK1','prev'),('IK2','ik')]:
                a,b=[np.asarray(source(v,view,i)) for i in (f,(f+1)%24)]
                x,y=a.any(axis=2),b.any(axis=2)
                row[k]=dict(xorOverUnion=float((x^y).sum()/(x|y).sum()),area=int(x.sum()),
                    meanChannelDeltaOnOverlap=float(abs(a.astype(float)-b)[x&y].mean()))
            pairs.append(row)
        report[view]=pairs
    (E/'silhouettes.json').write_text(json.dumps(report,indent=2)+'\n')


def movies():
    results=[]
    with tempfile.TemporaryDirectory() as td:
        for f in range(24):
            movie_frame(f).save(Path(td)/f'{f:02d}.png')
        for slow in [False,True]:
            name='ik1-vs-ik2'+('-slow' if slow else '')+'.mp4'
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
    silhouettes()
    movie_frame(18).save(E/'comparison.png')
    movies()
