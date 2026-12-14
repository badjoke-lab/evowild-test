"""Independent checks on the saved run, attribution replays and video map."""
import csv
import json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from audit import E, CACHE, game, source, rows, load, sha, mask_path, rig

contact=load(E/'contact.json')
checks=load(E/'detail-test.json')
movie=load(E/'movies.json')
parts=('engine','ranking','position','speed','camera','travel')
assert game['versions'][0]['initialHashes']==game['versions'][1]['initialHashes']
assert all(not s['errors'] and not s['glbRequests'] for s in game['versions'])
assert all(sha(E/m['file'])==m['sha256'] for m in movie)
assert [t['frame'] for t in movie[0]['mapping']]==list(range(180))
assert [t['frame'] for t in movie[1]['mapping']]==list(range(-90,0))
shots=load(E/'observer.json')['shots']
for rec in movie[2]['mapping']:
    f=rec['frame']
    assert rows[f+90]['pose'] in range(16,21)
    angle=rec['crop'][0]
    if angle is not None:
        for k in source:
            match=[t for t in shots if (t['frame'],t['angle'],t['key'])==(f,angle,k)]
            assert len(match)==1 and match[0]['detail']['poseSHA256']==rows[f+90][k]['poseSHA256']


def components(path,digest):
    assert sha(path)==digest
    mask=np.asarray(Image.open(path))[:,:,0]>0
    lab,count=ndi.label(mask,np.ones((3,3)))
    size=np.bincount(lab.ravel())
    ids=size[1:].argsort()[::-1]+1
    result=dict(components=int(count),largest=int(size[ids[0]]),second=0)
    if len(ids)>1:
        # Pixel-centre distance, not the width of the background gap.
        other=lab==ids[1]
        y,x=np.nonzero(other)
        cut=np.s_[max(0,y.min()-80):y.max()+81,max(0,x.min()-80):x.max()+81]
        if not np.any(lab[cut]==ids[0]):
            cut=np.s_[:,:]
        dist=ndi.distance_transform_edt(lab[cut]!=ids[0])
        result.update(second=int(size[ids[1]]),bounds=[int(x.min()),int(y.min()),int(x.max()),int(y.max())],
                      nearestMainPx=float(dist[other[cut]].min()))
    return result


def table(record,feet):
    f=record['frame']
    state,d=record['state'],record['draw']
    assert state['order']==[1] and state['rank']==1 and len(state['runners'])==1
    assert abs((91+f)*1000/30-state['elapsed_ms'])<1e-6
    assert record['ik1']['hashes']==record['ik2']['hashes']
    assert record['pose']==feet['pose'] and f==feet['frame']
    t=dict(frame=f,game_s=round(state['elapsed_ms']/1000,6),cameraView=state['view'],
           speed=state['runners'][0]['speed'],positionAlongTrack=state['distance'],rank=state['rank'],
           pose=record['pose'],fraction=d['fraction'],footBits=d['feet'],LOD=d['lod'],span=d['span'],
           spriteBank=d['bank'],spriteWeight=d['card'],loading=record['ik2']['atlasPending'])
    for part in parts:
        t[part+'Equal']=record['ik1']['hashes'][part]==record['ik2']['hashes'][part]
    for k in source:
        c=components(mask_path(k,f),record[k]['maskSHA256'])
        t[k+'Area']=record[k]['area']
        t[k+'ScaledArea']=feet[k]['normalizedArea']
        t[k+'SecondPixels']=c['second']
        t[k+'NearestMainPx']=c.get('nearestMainPx','')
        for quantity in ('compensatedPx','stripPx','roundingPx','gapRoadPx','gapTerrainPx'):
            t[k+'_'+quantity]=max((v[quantity] for v in feet[k]['feet'].values() if quantity in v),default='')
    return t


def main():
    subset=[table(s,a) for s,a in zip(rows,contact['rows'],strict=True)]
    for name,selection in [('frames',subset[90:]),('approach',subset[:90])]:
        with (E/(name+'.csv')).open('w') as out:
            w=csv.DictWriter(out,fieldnames=selection[0].keys(),lineterminator='\n')
            w.writeheader()
            w.writerows(selection)
    variants=[]
    for s in checks:
        k,f,mode=s['key'],s['frame'],s['pass']
        loc=CACHE/k/f'test-{f}-{mode}'
        assert not s['gl'] and sha(loc.with_suffix('.png'))==s['sha256']
        match=s['sha256']==rows[f+90][k]['pngSHA256']
        if mode!='fine' or s['level']=='fine':
            assert match
        variants.append(dict(key=k,frame=f,passName=mode,originalImageMatch=match,
                        **components(loc.with_name(loc.name+'-mask.png'),s['maskSHA256'])))
    summary=dict(fixedHz=30,frames=len(subset[90:]),views={v:sum(r['cameraView']==v for r in subset[90:])
                 for v in ('race','follow')},equal={p:sum(r[p+'Equal'] for r in subset[90:]) for p in parts},
                 approachFrames=len(subset[:90]),elbow17to18={key:rig[17]['chains']['nearF']['next'][prop][0]
                 for key,prop in [('ik1','oldTurns'),('ik2','turns')]},
                 timing=contact['report'],diagnostics=variants,
                 sha256={p.name:sha(p) for p in sorted(E.iterdir()) if p.name!='summary.json' and p.is_file()})
    (E/'summary.json').write_text(json.dumps(summary,indent=1)+'\n')
    print(summary['equal'],summary['views'],len(variants),'diagnostic images')


if __name__=='__main__':
    main()
