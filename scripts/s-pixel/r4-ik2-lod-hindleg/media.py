"""Compose the native game images, a fixed crop replay, and diagnostic plates."""
from functools import lru_cache
import json
import subprocess
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from report import E,read_image,keys,ticks,load,digest,islands

BG='#0a161f'
INK='#eef4f5'
NOTE='#abc4d0'
OLD='#ffbb81'
NEW='#6ae1c3'
FINE='#97c4ff'
LINE='#2c434f'
labels=['旧 LOD','脚の断面を保護','fine　診断用']
palette=[OLD,NEW,FINE]
nearest=Image.Resampling.NEAREST


@lru_cache(None)
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',size)


def text(draw,x,y,string,size=21,color=INK):
    draw.text((x,y),string,font=font(size),fill=color)


def board(w,h):
    im=Image.new('RGB',(w,h),BG)
    return im,ImageDraw.Draw(im)


def stamp(f):
    r=ticks['old'][90+f]
    return f"F{f:03d}    {r['game_ms']/1000:.3f} s    姿勢 {r['pose']:02d}"


def tile(k,f,box,zoom):
    x,y,u,v=box
    return read_image(k,f).crop(box).resize(((u-x)*zoom,(v-y)*zoom),nearest)


def grid(name,title,frames,boxes,zooms,fine=False):
    versions=(*keys,'fine') if fine else keys
    w,h=[(boxes[0][i+2]-boxes[0][i])*zooms[0] for i in range(2)]
    page,d=board((w+10)*len(frames)+38,(h+43)*len(versions)+123)
    text(d,24,10,title,26)
    for j,(f,b,z) in enumerate(zip(frames,boxes,zooms,strict=True)):
        x=24+j*(w+10)
        rec=ticks['old'][90+f]
        text(d,x,60,f"F{f:03}    姿勢 {rec['pose']:02d}",21,NEW)
        text(d,x,90,f"{rec['game_ms']/1000:.3f} s     {rec['lod']}    ×{z}",17,NOTE)
        for i,key in enumerate(versions):
            y=121+i*(h+43)
            im=tile(key,f,b,z)
            assert im.size==(w,h)
            page.paste(im,(x,y))
            text(d,x,y+h,labels[i],18,palette[i])
    page.save(E/(name+'.png'))


def closeup():
    page,d=board(1600,1160)
    text(d,24,14,'Follow    /    奥側後脚　　姿勢09',31)
    text(d,970,22,'同じ描画範囲を8倍表示　　IK2   /   race 表面',21,NOTE)
    for j,f in enumerate([95,96]):
        x=24+j*788
        text(d,x,85,stamp(f),23)
        for i,key in enumerate(keys):
            y=144+i*494
            color=palette[i]
            text(d,x,y,labels[i],22,color)
            text(d,x+393,y,'8近傍の連結成分',19,NOTE)
            box=(267,328,313,383) if f==95 else (267,332,313,387)
            im=tile(key,f,box,8)
            page.paste(im,(x,y+40))
            mask=read_image(key,f,True)
            main,_,_=islands(mask)
            pixels=np.zeros((*mask.shape,3),'u1')
            pixels[:]=[21,39,50]
            pixels[mask]=[255,187,129]
            pixels[main]=[106,225,195]
            page.paste(Image.fromarray(pixels).crop(box).resize(im.size,nearest),(x+393,y+40))
    text(d,24,1130-13,'緑は胴体とつながった画素、橙は分離した画素。左はゲーム画面の切り出し、右は実際の走者マスク。',20,NOTE)
    page.save(E/'F095-F096.png')


def cross_sections():
    info=load('connectivity.json')['lod']
    im,d=board(1496,1016)
    text(d,28,12,'姿勢09　　奥側後脚の断面　/　Y = 100',30)
    text(d,28,67,'画面上で切れる脛を水平に切断。点は三角形と切断面の交点。各図の倍率と範囲は同一。',20,NOTE)
    for i,l in enumerate(['race','mid']):
        for j,k in enumerate(['old','new','fine']):
            x,y=28+j*484,127+i*424
            row=info['old' if k=='fine' else k]['fine' if k=='fine' else l]['rows'][9]['farH']
            text(d,x,y,labels[j]+('    /    '+l if k!='fine' else ''),22,palette[j])
            d.rectangle((x,y+44,x+466,y+349),fill='#142831')
            def screen(p):
                return (round(x+233+(p[0]-253)*20),round(y+194+(p[1]+53)*20))
            for xx in range(241,262,2):
                sx,_=screen([xx,0])
                d.line((sx,y+44,sx,y+349),fill=LINE)
            for zz in range(-59,-46,2):
                _,sy=screen([0,zz])
                d.line((x,sy,x+466,sy),fill=LINE)
            for face in row['faces']:
                points=[]
                for a,b in zip(face,face[1:]+face[:1]):
                    u,v=[np.array(row['vertices'][str(n)]) for n in (a,b)]
                    if (u[1]<100)!=(v[1]<100):
                        p=u+(v-u)*((100-u[1])/(v[1]-u[1]))
                        pt=screen(p[[0,2]])
                        assert x<pt[0]<x+466 and y+44<pt[1]<y+349
                        points.append(pt)
                d.line(points,fill=palette[j],width=4)
                for xx,yy in points:
                    d.ellipse([xx-4,yy-4,xx+4,yy+4],fill=INK)
            text(d,x,y+357,f"横切る面  {len(row['faces'])} 枚　　 断面積  {row['area']:.2f}",21)
    text(d,28,967,'横軸 X、縦軸 Z。格子間隔は原画座標で2。旧版は同じ線分を逆方向にたどるため面積がゼロ。',19,NOTE)
    im.save(E/'sections.png')


def plates():
    closeup()
    cross_sections()
    grid('focus','Follow　後脚の変化　/　上から旧版、修正版、診断用 fine',list(range(94,100)),
         [(249,285,357,399)]*6,[2]*6,True)
    grid('switch','Follow　接近時のLOD切替　/　同一の時刻とカメラ',
         [90,91,92,101,102,103],[(224,211,360,414)]*6,[2]*6)
    grid('race','Race　前後脚・尾・頭冠の確認　/　3倍表示',
         [7,20,49,50,67,83],[(313,214,409,322)]*6,[3]*6,True)
    grid('follow','Follow　頭冠・骨盤・尾・前脚の確認　/　同じ方向からの別描画を最下段に併記',
         [93,94,95,96,97,98],[(239,219,359,399)]*6,[2]*6,True)


def panel(f,zoom=False):
    r=ticks['old'][f+90]
    view=r['view'].capitalize()
    stage,d=board(1536,720)
    text(d,24,9,'RIDGE OVAL     /     S     IK2',25)
    text(d,555,9,view+'     /     '+r['lod'],25,NEW)
    text(d,1115,12,stamp(f),22)
    d.line((24,57,1512,57),fill=LINE,width=2)
    for j,key in enumerate(keys):
        x=24+752*j
        text(d,x,66,labels[j],22,palette[j])
        if zoom:
            box,z=((288,214,472,339),4) if f<90 else ((208,255,452,421),3)
            im=tile(key,f,box,z)
        else:
            im=read_image(key,f)
        stage.paste(im,(x+(736-im.width)//2,107+(500-im.height)//2))
    text(d,24,628,'1体　 /　 ゲーム状態・カメラ・姿勢・LOD 一致',19,NOTE)
    text(d,1186,628,f'固定範囲 {z}倍    /    1/6 速' if zoom else '30 Hz 固定時刻    /    等速',20,NOTE)
    for i in range(24):
        x=24+i*62
        d.line((x,686,x+56,686),fill=NEW if i==r['pose'] else LINE,width=8)
    return stage


def encode(name,frames,hold=1):
    target=E/(name+'.mp4')
    args=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24',
          '-video_size','1536x720','-framerate','30','-i','-','-c:v','libx264','-crf','14',
          '-preset','veryfast','-threads','2','-an','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as video:
        for f in frames:
            source=panel(f,hold>1)
            if f==95 and hold==1:
                source.save(E/'F095.png')
            pixels=source.tobytes()
            for _ in range(hold):
                video.stdin.write(pixels)
        video.stdin.close()
        assert video.wait()==0
    scan=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-select_streams','v:0',
      '-show_entries','stream=width,height,avg_frame_rate,duration,nb_read_frames','-of','json',target]))['streams'][0]
    assert scan['avg_frame_rate']=='30/1' and int(scan['nb_read_frames'])==len(frames)*hold
    peak=0
    # Compare both actor regions after decoding, including all repeated samples.
    with subprocess.Popen(['ffmpeg','-v','error','-xerror','-threads','2','-i',target,'-f','rawvideo',
                           '-pix_fmt','rgb24','-'],stdout=subprocess.PIPE) as decoder:
        for f in frames:
            expected=np.asarray(panel(f,hold>1),dtype=np.int16)
            for _ in range(hold):
                actual=np.frombuffer(decoder.stdout.read(1536*720*3),'u1').reshape(expected.shape)
                for x in (24,776):
                    region=np.s_[194:599,x+107:x+615]
                    peak=max(peak,float(abs(expected[region]-actual[region]).mean()))
        assert decoder.stdout.read()==b'' and decoder.wait()==0
    assert peak<8
    print(name,scan,peak,flush=True)
    return dict(name=target.name,sha256=digest(target.read_bytes()),stream=scan,hold=hold,frames=frames,
                peakCropMeanAbsoluteError=peak)


if __name__=='__main__':
    plates()
    movies=[encode('race-follow',list(range(180))),
            encode('hindleg',list(range(64,71))+list(range(90,105)),6),
            encode('approach',list(range(-90,0)))]
    (E/'movies.json').write_text(json.dumps(movies,indent=1)+'\n')
