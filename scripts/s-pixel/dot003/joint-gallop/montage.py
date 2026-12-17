"""Make reproducible, matched-phase thumbnails and normal/slowed comparison MP4s."""
import argparse, json, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--nga',type=Path,required=True,help='Full-resolution NGA Plate 626 JPEG')
p.add_argument('--frames',type=Path,required=True)
p.add_argument('--pattern',default='side-{generation}-{pose:02}.png')
p.add_argument('--output',type=Path,default=Path('public/s-pixel-lab/dot003/joint-gallop'))
p.add_argument('--stills-only', action='store_true', help='Render representative stills even when full bake has not passed gate')
a=p.parse_args()
a.output.mkdir(parents=True,exist_ok=True)
ref=Image.open(a.nga).convert('RGB')
assert ref.size==(3338,2551),ref.size
xx=[48,830,1652,2466,3281]; yy=[33,689,1323,1951]; hh=[610,570,560,570]
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
heading=ImageFont.truetype(font,21); sub=ImageFont.truetype(font,13); footer=ImageFont.truetype(font,16)
W,H=380,292
phases={3:3,8:11,10:14,11:16}
def draw(pose,exposure):
    k=exposure-1; i,j=k%4,k//4
    ph=ImageOps.mirror(ref.crop((xx[i]+8,yy[j]+4,xx[i+1]-10,yy[j]+hh[j])))
    items=[ph]+[Image.open(a.frames/a.pattern.format(generation=g,pose=pose)).convert('RGB') for g in range(3)]
    labels=[f'Photograph 626 | exposure {exposure:02}', 'Old IK2', 'Batch 002', 'Batch 003']
    captions=['NGA, 1887 | mirrored to match S','Baseline','Hoof-endpoint retarget','Multi-joint retarget']
    frame=Image.new('RGB',(W*4,H),'#121c29'); pen=ImageDraw.Draw(frame)
    for n,(pic,lbl,caption) in enumerate(zip(items,labels,captions)):
        img=ImageOps.contain(pic,(W-6,H-81),Image.Resampling.LANCZOS)
        frame.paste(img,(W*n+(W-img.width)//2,51+(H-83-img.height)//2))
        pen.text((W*n+8,6),lbl,fill='white',font=heading)
        pen.text((W*n+8,34),caption,fill='#c4d2e2',font=sub)
    pen.text((8,H-24),f'S pose {pose:02}/23 | Same S cadence across generations | Photographs are phase-matched stills, not a real-time horse recording',font=footer,fill='#d5e1ef')
    return frame
if not a.stills_only:
    with tempfile.TemporaryDirectory(prefix='horse003-montage-') as tmp:
        for f in range(24):
            k=min(14,int(f*15/24+.5))+1
            draw(f,k).save(Path(tmp)/f'{f:02}.png')
        # Three identical repetitions. .72 s S design period and 1.5 s review period.
        for mode,fps in [('normal','100/3'),('slow','16')]:
            dest=a.output/f'four-{mode}.mp4'
            subprocess.run(['ffmpeg','-threads','2','-v','error','-y','-stream_loop','2','-framerate',fps,'-i',f'{tmp}/%02d.png','-frames:v','72','-c:v','libx264','-threads','3','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
            subprocess.run(['ffmpeg','-threads','2','-v','error','-i',str(dest),'-f','null','-'],check=True)
for k,f in phases.items():
    draw(f,k).save(a.output/f'keyframe-626-{k:02}.jpg',quality=90,optimize=True)
(a.output/'montage-timing.json').write_text(json.dumps({'source':'https://www.nga.gov/artworks/167044-plate-number-626-annie-g-galloping','nominalExposureDeltaSeconds':0.031,'historicalFirstToLastSeconds':0.465,'sourceRule':'nearest ordinal sample in exposures 1–15; off-by-one tie forward; 16 closure not looped; mirrored','keyframes':phases,'sNormalCycleSeconds':0.72,'sSlowCycleSeconds':1.5,'cyclesPerVideo':3,'submittedFramesPerVideo':None if a.stills_only else 72},indent=2)+'\n')
