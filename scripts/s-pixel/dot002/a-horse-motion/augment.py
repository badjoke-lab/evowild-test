from pathlib import Path
from PIL import Image, ImageDraw
import json,math,statistics,hashlib
from parse import parse, point
from collections import Counter
labels=['nearF','farF','nearH','farH']
colors=['#ffdc00','#ff5dad','#39e7ff','#8aff6a']
def angle(a,b,c):
    x=[a[i]-b[i] for i in range(2)]; y=[c[i]-b[i] for i in range(2)]
    den=math.hypot(*x)*math.hypot(*y)
    return None if not den else round(math.degrees(math.acos(max(-1,min(1,sum(c*d for c,d in zip(x,y))/den)))),1)
def run(p):
    q=parse(p); fs=q['frames']; L=statistics.median(f['trunk']['lengthPx'] for f in fs)
    src=Path(f'{p}.jpg')
    q.update(sourceSha256=hashlib.sha256(src.read_bytes()).hexdigest(),nominalTiming=({"photoIntervalSeconds":.031,"strideSeconds":.46,"type":"Amon Carter catalogue inscription for Plate 626; not an independent measurement or exact timestamp"} if p==626 else None),projections="Manual landmarks from the NGA scan; proximal centers inferred through the body/rider, crossing or obscured limbs uncertain. No accuracy claim below a few image pixels.",fixedNormalization="Length is plate median projected hip-to-shoulder; camera/framing prevent world travel measurement",medianTorsoPx=L)
    points={}
    for line in Path(f'joints{p}.txt').read_text().splitlines():
        if line.startswith('#'): continue
        n,*t=line.split(); points[int(n)]=[None if x=='-' else point(x) for x in t]
    im=Image.open(src).convert('RGB'); im=im.resize((1200,round(im.height*1200/im.width)),Image.Resampling.LANCZOS); d=ImageDraw.Draw(im)
    for f in fs:
        n=f['frame']; T=f['trunk']; landmarks=f['landmarksPx']; root=landmarks['hip']; o=(T['hipX'],T['groundY'])
        for a,b in [('hip','shoulder'),('shoulder','neck'),('neck','head')]:
            d.line((tuple(landmarks[a]),tuple(landmarks[b])),fill='white',width=2)
        for k,xy in landmarks.items():
            x,y=xy;d.ellipse((x-2,y-2,x+2,y+2),fill='white')
        f['bodyFixedScale']={k:[(x-o[0])/L,(o[1]-y)/L] for k,(x,y) in landmarks.items()}
        cell=(1200//(4 if p==626 else 5))
        f['hipWithinCellNorm']=(root[0]-((n-1)%(4 if p==626 else 5))*cell)/L
        d.line((root[0]-18,o[1],root[0]+18,o[1]),fill='white',width=1)
        for i,(k,col) in enumerate(zip(labels,colors)):
            a=landmarks['shoulder' if i<2 else 'hip']; b,c=points[n][2*i:2*i+2]; h=f['paws'][k]['imagePx']; chain=[a,b,c,h]
            angles=[angle(*chain[i:i+3]) if all(chain[i:i+3]) else None for i in range(2)]
            f['paws'][k].update(chainPx=chain, chainFixedScale=[None if x is None else [(x[0]-o[0])/L,(o[1]-x[1])/L] for x in chain], jointAnglesImageDeg=angles, trackingCaveat="projected centers/track assignment visually estimated; hidden side not anatomically verified")
            for u,v in zip(chain,chain[1:]):
                if u and v:d.line((tuple(u),tuple(v)),fill=col,width=1)
            for xy in chain:
                if xy:
                    x,y=xy; d.ellipse((x-2,y-2,x+2,y+2),outline=col,fill=col if xy==h and f['paws'][k]['contact'] is True else None)
    q['contactObservations']={k:{"contactFrames":[f['frame'] for f in fs if f['paws'][k]['contact'] is True],"uncertainFrames":[f['frame'] for f in fs if f['paws'][k]['contact'] is None]} for k in labels}
    q['clearFlightFrames']=[f['frame'] for f in fs if f['flight'] is True]
    q['stanceDurationSeconds']=None
    q['catalogue']={"url":"https://archives.upenn.edu/wp-content/uploads/2018/01/muybridge-animal-locomotion-catalogue.pdf#page=47","lateralFrames":len(fs),"photographedStrideFraction":1 if p==626 else .75,"timeUnit":"seconds","nominalFrameInterval":.031 if p==626 else None,"note":None if p==626 else "Catalogue note 2: No record of intervals of time between phases."}
    if p==626:
        # Exposure times are unknown; these are not timestamps for the scans.
        for f in fs: f['nominalTimeFromFirstSeconds']=round((f['frame']-1)*.031,3)
    for obs in q['contactObservations'].values():
        f=obs['contactFrames']; obs['positiveSampleCount']=len(f)
        obs['firstToLastPositiveSampleSpanNominalSeconds']=(round((f[-1]-f[0])*.031,3) if p==626 and len(f)>1 else None)
    q['flightFirstToLastPositiveSampleSpanNominalSeconds']=.062 if p==626 else None
    assert len(fs)==({626:16,628:20}[p])
    for f in fs:
        for k,z in f['paws'].items():
            assert 0<=z['imagePx'][0]<im.width and 0<=z['imagePx'][1]<im.height
    Path(f'{p}-track.json').write_text(json.dumps(q,ensure_ascii=False,indent=2)+'\n')
    im.save(f'{p}-overlay.jpg',quality=86,optimize=True)
    print(p,len(fs),q['clearFlightFrames'],q['contactObservations'])
for p in (626,628):run(p)
