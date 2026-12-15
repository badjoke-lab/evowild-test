"""Measure displayed connectivity and resource cost. No new gameplay inputs."""
from pathlib import Path
import csv
import os
import json
import numpy as np
from PIL import Image
from scipy import ndimage
from build import E, LAB, OUT, RUNTIME, digest, read

CACHE=Path(os.environ.get('HIND_CACHE','/tmp/ik2-hindleg'))
load=lambda name:json.loads((E/name).read_text())
run=load('run.json')
prior=LAB/'r4-ik2-ridge-one/evidence'
ticks={v['key']:v['ticks'] for v in run['pair']}
keys=('old','new')
diagnostic=load('diagnostic.json')
stages=('mid','race','fine')


def read_image(key,f,mask=False):
    ref=diagnostic[f] if key=='fine' else ticks[key][90+f]
    assert ref['frame']==f
    path=CACHE/key/(str(f)+('-mask' if mask else '')+'.png')
    assert digest(path.read_bytes())==ref['maskSHA256' if mask else 'pngSHA256']
    im=Image.open(path).convert('RGB')
    assert list(im.size)==run['raster']
    return np.asarray(im)[:,:,0]!=0 if mask else im


def islands(mask):
    labels,_=ndimage.label(mask,np.ones((3,3)))
    count=np.bincount(labels.ravel())[1:]
    ids=count.argsort()[::-1]+1
    main=labels==ids[0]
    second=(labels==ids[1]) if len(ids)>1 else np.zeros_like(main)
    size=int(second.sum())
    if not size:
        return main,second,dict(secondPx=0,nearestPx=None,bounds=None)
    y,x=np.where(second)
    box=list(map(int,[x.min(),y.min(),x.max()+1,y.max()+1]))
    cut=np.s_[max(0,y.min()-60):y.max()+61,max(0,x.min()-60):x.max()+61]
    if not main[cut].any():
        cut=np.s_[:,:]
    nearest=ndimage.distance_transform_edt(~main[cut])[second[cut]].min()
    return main,second,dict(secondPx=size,nearestPx=round(float(nearest),3),bounds=box)


def shots():
    frames=[]
    reference=(prior/'game.json').read_bytes()
    assert digest(reference)==run['referenceSHA256']
    previous=json.loads(reference)
    for f in range(-90,180):
        o,n=(ticks[k][f+90] for k in keys)
        before=previous['samples'][f] if f>=0 else previous['approach'][f+90]
        assert o['engineSHA256']==n['engineSHA256']==before['ik2']['hashes']['engine']
        assert o['drawSHA256']==n['drawSHA256'] and o['pngSHA256']==before['ik2']['pngSHA256']
        assert not o['gl'] and not n['gl']
        masks={k:read_image(k,f,True) for k in keys}
        assert all(masks[k].sum()==ticks[k][f+90]['area'] for k in keys)
        _,part,old=islands(masks['old'])
        main,_,new=islands(masks['new'])
        same=o['pngSHA256']==n['pngSHA256']
        if o['lod'] in ('sprite','fine'):
            assert same
        row=dict(frame=f,gameSeconds=round(o['game_ms']/1000,6),view=o['view'],pose=o['pose'],
                 lod=o['lod'],stateMatch=True,drawParametersMatch=True,identicalPNG=same,
                 oldSecondPx=old['secondPx'],oldNearestPx=old['nearestPx'],oldBounds=old['bounds'],
                 newSecondPx=new['secondPx'],newNearestPx=new['nearestPx'],newBounds=new['bounds'],
                 oldSecondInNewBodyPx=int((part&main).sum()),
                 oldSecondStillSeparatePx=int((part&masks['new']&~main).sum()))
        if f in (67,95,96,97,98):
            assert row['oldSecondStillSeparatePx']==0
            assert row['oldSecondInNewBodyPx']>.95*row['oldSecondPx']
            if f in (95,96):
                assert old['nearestPx']==11
        if 0<=f<102:
            ref=read_image('fine',f,True)
            y,x=np.nonzero(ref)
            # Screen windows relative to the fine silhouette for this exact
            # camera. These are regions for review, not anatomical pixel IDs.
            v=(np.arange(len(ref))[:,None]-y.min())/np.ptp(y)
            u=(np.arange(ref.shape[1])[None,:]-x.min())/np.ptp(x)
            zones=dict(all=np.ones_like(ref),top=v<.21,left=(v>=.35)&(u<.31),
                       rightFoot=(v>=.55)&(u>.64),hip=(v>=.30)&(v<.53)&(u>.31)&(u<.6))
            for k in keys:
                for zone,region in zones.items():
                    row[k+'_'+zone+'Xor']=int(((masks[k]^ref)&region).sum())
        frames.append(row)
    with (E/'frames.csv').open('w') as out:
        w=csv.DictWriter(out,fieldnames=frames[90].keys(),lineterminator='\n')
        w.writeheader()
        w.writerows(frames)
    metrics={}
    for l in stages:
        selected=[r for r in frames[90:] if r['lod']==l]
        metrics[l]=dict(count=len(selected),identicalPNG=sum(r['identicalPNG'] for r in selected),
            largeIslands={k:sum(r[k+'SecondPx']>=30 for r in selected) for k in keys},
            maxSecond={k:max(r[k+'SecondPx'] for r in selected) for k in keys},
            vsFine={field:sum(r[field] for r in selected) for field in selected[0] if field.endswith('Xor')})
    metrics['moreXorFrames']=[r['frame'] for r in frames[90:192] if r['old_allXor']<r['new_allXor']]
    return metrics


def costs():
    bench=load('timing.json')
    topo=load('connectivity.json')
    costs={}
    for l in stages:
        costs[l]={}
        for k in keys:
            measures=[r for r in bench['log'] if r['lod']==l]
            samples=[s for r in measures for s in r['samples'] if s['key']==k]
            assert len(samples)==50
            metrics=topo['lod'][k][l]['report'].copy()
            for name in ('vertices','triangles'):
                metrics['average'+name.title()]=round(metrics[name]/24,2)
            for field in ('submitMs','syncMs'):
                metrics[field]=dict(zip(('median','p95'),np.percentile([s[field] for s in samples],[50,95]).round(3).tolist()))
            metrics['averageSubmitted']=round(float(np.mean([r['submitted'][k] for r in measures])),1)
            costs[l][k]=metrics
    packages={}
    for k,folder in zip(keys,[RUNTIME,OUT/'runtime']):
        files=[folder/'geometry.gz',folder/'index.json',RUNTIME/'paint.gz']
        info=read(folder)[0]
        packages[k]=dict(bytes={p.name:p.stat().st_size for p in files},total=sum(p.stat().st_size for p in files),
                         vertexBytes=info['vertexBytes'],indexBytes=info['indexBytes'],
                         sha256={p.name:digest(p.read_bytes()) for p in files})
        hashes={a['sha256'] for a in next(v for v in run['pair'] if v['key']==k)['assets']}
        assert set(packages[k]['sha256'].values())<=hashes
    return dict(costs=costs,packages=packages)


def report():
    result=costs()
    result['screen']=shots()
    result['stateMatches']=180
    result['approachMatches']=90
    result['unchangedRoadSHA256']=digest((prior/'road.json').read_bytes())
    (E/'summary.json').write_text(json.dumps(result,indent=1)+'\n')
    print(result['screen'])


if __name__=='__main__':
    report()
