"""Lay out unaltered game captures on synchronized film tracks and review plates."""
from functools import lru_cache
import subprocess
import json
import numpy as np
from PIL import Image,ImageDraw,ImageFont

from audit import E,CACHE,rows,load,frame_path,sha

contact=load(E/'contact.json')['rows']
observers=load(E/'observer.json')['shots']
BG='#0c171e'
PANEL='#152630'
INK='#f0f4f4'
MUTED='#adc3cb'
OLD='#ffbd82'
NEW='#6be3c7'
BLUE='#76c3ff'
PAIRS=[('ik1',OLD),('ik2',NEW)]
NEAR=Image.Resampling.NEAREST
NAMES=['手前前脚','奥側前脚','手前後脚','奥側後脚']


@lru_cache(None)
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',size)


def text(img,x,y,s,size=20,color=INK):
    ImageDraw.Draw(img).text((x,y),s,font=font(size),fill=color)


def line(img,x,y,u,v,color,width=1):
    ImageDraw.Draw(img).line((x,y,u,v),fill=color,width=width)


def record(f):
    return rows[f+90]


def image(key,f,angle=None):
    if angle is None:
        file=frame_path(key,f)
        digest=record(f)[key]['pngSHA256']
    else:
        file=CACHE/key/f'observer-{f}-{angle}.png'
        digest=next(s['sha256'] for s in observers if (s['key'],s['frame'],s['angle'])==(key,f,angle))
    assert sha(file)==digest
    return Image.open(file).convert('RGB')


def stamp(f):
    r=record(f)
    return f"F{f:03d}    {r['state']['elapsed_ms']/1000:.3f} s    姿勢 {r['pose']:02d}"


def panel(f,detail=None):
    r=record(f)
    d=r['draw']
    stage=Image.new('RGB',(1536,720),BG)
    view=r['state']['view'].capitalize()
    if detail:
        angle,box,zoom=detail
        title=f'{view}　前脚拡大' if angle is None else '検証用カメラ　'+{0:'正面',45:'斜め45°',90:'側面'}[angle]
        rate=f'{zoom}倍拡大   /   1/6 速'
    else:
        title=view+('　接近区間' if f<0 else '')
        rate='30 Hz 固定時刻   /   等速'
    text(stage,24,11,'RIDGE OVAL    /    S  01',26)
    text(stage,364,10,title,26,NEW)
    text(stage,1118,14,stamp(f),22)
    line(stage,24,59,1512,59,'#35505e')
    for col,(key,color) in enumerate(PAIRS):
        x=24+752*col
        text(stage,x,69,['IK1    旧候補','IK2    前脚・足裏の修正候補'][col],21,color)
        shot=image(key,f,angle if detail else None)
        if detail:
            shot=shot.crop(box)
            shot=shot.resize((shot.width*zoom,shot.height*zoom),NEAR)
            assert shot.width<=736 and shot.height<=500
        stage.paste(shot,(x+(736-shot.width)//2,110+(500-shot.height)//2))
    planted=' ・ '.join(n for j,n in enumerate(NAMES) if d['feet']&(1<<j)) or 'なし'
    text(stage,24,630,'接地指定　'+planted,20)
    if detail and angle is not None:
        text(stage,660,630,'別撮り　/　同じ走行時刻',19,MUTED)
    else:
        text(stage,638,630,f"LOD  {d['lod']}     投影幅 {d['span']:.1f} px",19,MUTED)
    text(stage,1190,630,rate,20,MUTED)
    for i in range(24):
        x=24+i*62
        line(stage,x,687,x+56,687,NEW if i==r['pose'] else '#304854',8)
    return stage


def timeline():
    # Fixed windows within each shot. No tracking, smoothing or tweening.
    parts=[(7,20,None,(322,239,412,309),7),(108,116,None,(240,280,424,405),4),
           (152,160,None,(240,280,424,405),4),(152,159,0,(278,240,462,365),4),
           (152,159,45,(247,240,431,365),4),(152,159,90,(244,240,428,365),4)]
    for lo,hi,a,box,scale in parts:
        for f in range(lo,hi+1):
            yield f,(a,box,scale)


def encode(name,sequence):
    target=E/(name+'.mp4')
    args=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24',
          '-video_size','1536x720','-framerate','30','-i','-','-c:v','libx264','-crf','15',
          '-preset','veryfast','-threads','2','-an','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
    mapping=[]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as video:
        for f,detail in sequence:
            composite=panel(f,detail)
            if name=='race-follow' and f in (13,156):
                composite.save(E/('race.png' if f==13 else 'follow.png'))
            data=composite.tobytes()
            hold=6 if detail else 1
            mapping.append(dict(frame=f,first=len(mapping)*hold,hold=hold,crop=detail))
            for _ in range(hold):
                video.stdin.write(data)
        video.stdin.close()
        assert video.wait()==0
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-select_streams','v:0',
           '-show_entries','stream=width,height,avg_frame_rate,duration,nb_read_frames','-of','json',target]))['streams'][0]
    assert int(info['nb_read_frames'])==sum(s['hold'] for s in mapping) and info['avg_frame_rate']=='30/1'
    # Decode every pair and check placement, frame order and labels against
    # its pre-encode composite (a small codec error is expected).
    count=0
    peak=0
    with subprocess.Popen(['ffmpeg','-v','error','-xerror','-threads','2','-i',target,'-f','rawvideo',
                           '-pix_fmt','rgb24','-'],stdout=subprocess.PIPE) as decoder:
        for m in mapping:
            expected=np.asarray(panel(m['frame'],m['crop']),dtype=np.int16)
            for _ in range(m['hold']):
                buf=decoder.stdout.read(1536*720*3)
                actual=np.frombuffer(buf,'u1').reshape(expected.shape)
                # Include the actor region; don't let sky and grass dominate.
                diff=abs(actual-expected)
                for x0 in (24,776):
                    peak=max(peak,float(diff[244:570,x0+186:x0+550].mean()))
                count+=1
        assert decoder.stdout.read()==b'' and decoder.wait()==0
    assert peak<8
    print(name,count,'decoded',peak,flush=True)
    return dict(file=target.name,sha256=sha(target),stream=info,peakCropMeanAbsoluteError=peak,mapping=mapping)


def grid(name,title,frames,box,zoom,angle=None):
    w,h=(box[2]-box[0])*zoom,(box[3]-box[1])*zoom
    canvas=Image.new('RGB',((w+8)*len(frames)+40,2*h+204),BG)
    text(canvas,24,10,title,25)
    for j,f in enumerate(frames):
        x=24+j*(w+8)
        text(canvas,x,57,'姿勢 '+str(record(f)['pose']).zfill(2),20,NEW)
        text(canvas,x,87,f"F{f:03}    {record(f)['state']['elapsed_ms']/1000:.3f}s",16,MUTED)
        for i,(key,color) in enumerate(PAIRS):
            y=124+i*(h+38)
            tile=image(key,f,angle).crop(box).resize((w,h),NEAR)
            canvas.paste(tile,(x,y))
            text(canvas,x,y+h,key.upper()+'    '+(record(f)['draw']['lod'] if angle is None else 'fine'),17,color)
    canvas.save(E/(name+'.png'))


def plate():
    for name,t,frames,box,z,angle in [
        ('race-steps','Race　前脚の伸展　/　同一範囲を3倍表示',[7,10,13,16,20],(315,217,425,321),3,None),
        ('slip','Follow　手前後脚の接地　/　同一範囲を5倍表示',[134,135,136,137,138],(242,375,304,446),5,None),
        ('foot-break','Follow　接近中の後脚　/　同一範囲を3倍表示',[94,95,96,97,98,99],(238,283,360,409),3,None),
        ('front-steps','Follow　前脚の伸展　/　同一範囲を3倍表示',[152,154,156,157,159],(293,268,385,412),3,None),
        ('angle-45','補助視点　斜め45°　/　同じ走行時刻の別撮り',[152,154,156,157,159],(278,194,408,364),2,45),
        ('angle-0','補助視点　正面　/　同じ走行時刻の別撮り',[152,154,156,157,159],(302,195,432,365),2,0),
        ('angle-90','補助視点　側面　/　同じ走行時刻の別撮り',[152,154,156,157,159],(251,194,381,364),2,90),
        ('wrap','Follow　周期の継ぎ目　/　23 → 00',[121,122,123,124,125],(250,197,385,445),2,None),
        ('lod-start','Race　開始時の遠景読込　/　姿勢00',[ -87,-86,-85,-84,-83],(328,225,406,296),4,None),
        ('lod','Follow　カメラ移動中の表示切替',[90,91,92,101,102,103],(228,204,376,428),2,None)]:
        grid(name,t,frames,box,z,angle)
    contacts()
    detail_plate()


def detail_plate():
    log=load(E/'detail-test.json')
    page=Image.new('RGB',(1544,1680),BG)
    text(page,24,12,'脚先の切れ方　/　通常のゲーム画面と、同じカメラでの再描画',27)
    text(page,24,63,'各組の左が本編。右は検証時だけ同じ姿勢の fine を選択。カメラ、位置、足裏の補正量は同一。',20,MUTED)
    tests=[(7,(321,243,411,313),4),(67,(321,243,411,313),4),(95,(237,275,357,409),3),(98,(237,275,357,409),3)]
    y=108
    for f,box,z in tests:
        level=record(f)['draw']['level']
        height=(box[3]-box[1])*z
        for k,(key,color) in enumerate(PAIRS):
            for i,mode in enumerate(['native','fine']):
                x=24+k*758+i*374
                file=CACHE/key/f'test-{f}-{mode}.png'
                digest=next(s['sha256'] for s in log if (s['key'],s['frame'],s['pass'])==(key,f,mode))
                assert sha(file)==digest
                if not i:assert digest==record(f)[key]['pngSHA256']
                text(page,x,y,key.upper()+('  本編 '+level if i==0 else '  検証用 fine'),19,color)
                text(page,x+190,y,('Race' if f<90 else 'Follow')+f"   {record(f)['state']['elapsed_ms']/1000:.3f}s",16,MUTED)
                tile=Image.open(file).convert('RGB').crop(box).resize((360,height),NEAR)
                page.paste(tile,(x,y+35))
                text(page,x+9,y+39,f"F{f:03}   姿勢 {record(f)['pose']:02}",16)
        y+=height+50
    assert y==1672
    page.save(E/'detail.png')


def contacts():
    page=Image.new('RGB',(1600,1096),BG)
    text(page,24,12,'Follow　/　接地指定の足裏と地面',26)
    text(page,24,62,'各組の左が原画面の切り出し、右が同じ画像に投影位置を表示したもの。固定範囲を8倍で表示。',19,MUTED)
    for j,(color,title) in enumerate([(INK,'接地セル重心'),(OLD,'路面 Y = 0.030'),(NEW,'緑地 Y = −0.030')]):
        x=26+j*304
        line(page,x,123,x+31,123,color,4)
        text(page,x+42,105,title,20,color)
    text(page,995,105,'白と橙の高さはほぼ一致します。',19,MUTED)
    for j,(f,n,leg) in enumerate([(112,'nearF','手前前脚'),(133,'farH','奥側後脚'),(176,'farH','奥側後脚')]):
        y=160+j*309
        text(page,24,y,stamp(f)+'　／　'+leg,20)
        cx,cy=np.rint(contact[f+90]['ik2']['feet'][n]['pixel']).astype(int)
        box=(cx-23,cy-19,cx+23,cy+9)
        for k,(key,color) in enumerate(PAIRS):
            a=contact[f+90][key]['feet'][n]
            tile=image(key,f).crop(box).resize((368,224),NEAR)
            x=24+k*788
            page.paste(tile,(x,y+40))
            page.paste(tile,(x+380,y+40))
            for field,ink,dx1,dx2 in [('terrainPixel',NEW,-75,75),('roadPixel',OLD,5,75),('pixel',INK,-75,-5)]:
                px,py=a[field]
                u=x+380+(px-box[0])*8
                v=y+40+(py-box[1])*8
                line(page,u+dx1,v,u+dx2,v,'#0b161f',6)
                line(page,u+dx1,v,u+dx2,v,ink,3)
            text(page,x,y+265,f"{key.upper()}    投影距離　路面 {a['gapRoadPx']:.2f} px　緑地 {a['gapTerrainPx']:.2f} px",18,color)
    page.save(E/'contact.png')


if __name__=='__main__':
    plate()
    movies=[encode('race-follow',[(f,None) for f in range(180)]),
            encode('lod-approach',[(f,None) for f in range(-90,0)]),
            encode('foreleg',list(timeline()))]
    (E/'movies.json').write_text(json.dumps(movies,indent=1)+'\n')
