"""Reproduce the fold before quantization and test the released buffers."""
import json
import numpy as np
from build import (E, OUT, RUNTIME, META, STEP, ORIGIN, digest, original, shell,
                   protect, reduce, toe_distances, read, part)
from sections import cut, profiles

LEVELS = ('mid','race','fine')


def far_shin(v,t):
    section = cut(v,t,[250,100],np.array([0.,1.]),-51)
    used = sorted({i for face in section['faces'] for i in face})
    section['vertices'] = {i:v[i].round(5).tolist() for i in used}
    return section


def trace():
    # Run only the reducer with identical prefiltered positions and indices.
    # Target counts are independent solves from the same shell, not a cascade.
    s = shell(original(),10)
    locked,_ = protect(s,10)
    targets = {str(n):n for n in (3200,2000,1600,1400,1308,1180,948,820)}
    result = dict(sourceVertices=len(s[0]),sourceTriangles=len(s[2])//3,
                  sourceCut=far_shin(s[1]+ORIGIN,s[2].reshape(-1,3)))
    for name,constraints in [('legacy',s[3]),('protected',locked)]:
        group = {}
        for n,v,t,used,fit in reduce(s,constraints,targets):
            pre = far_shin(fit,t)
            post = far_shin(v/64*STEP+ORIGIN,t)
            group[n] = dict(vertices=len(v),triangles=len(t),beforeQuantization=pre,afterQuantization=post,
                            shellIds={i:int(used[i]) for i in pre['vertices']})
        result[name] = group
    assert result['legacy']['1180']['beforeQuantization']['area']==0
    assert result['protected']['1180']['beforeQuantization']['area']>0
    return result


def details(data,p,l):
    v,t = part(data,p,l)
    samples = profiles(data,p,l)
    values = [a for items in samples.values() for a in items]
    distances = toe_distances(v,t,p)
    row = dict(pose=p-1,lod=l,vertices=len(v),triangles=len(t),toeDistance=distances,
               missingPaths=[n for n,d in distances.items() if d is None or d>18],
               flatCuts=values.count(0),unclosed=values.count(None),areas=samples)
    if p==10:
        xyz = v/64*STEP+ORIGIN
        row['farH'] = far_shin(xyz,t)
        # Include the hock and ankle on either side of the slice, not just
        # the crossing faces. The tail is outside this local envelope.
        ids = np.flatnonzero((xyz[:,0]>205)&(xyz[:,0]<293)&(xyz[:,2]<-30)&
                            (xyz[:,1]>=51)&(xyz[:,1]<=185))
        row['farHRegion'] = dict(vertices={int(i):xyz[i].round(4).tolist() for i in ids},
                                 triangles=t[np.isin(t,ids).all(1)].tolist())
    return row


def run():
    old,new = read(RUNTIME),read(OUT/'runtime')
    assert META['shape'][0]==128
    assert META['referenceSHA256']==digest((OUT.parents[2]/META['reference']).read_bytes())
    for pose in range(25):
        for level in (LEVELS if not pose else ['fine']):
            assert all(np.array_equal(a,b) for a,b in zip(part(old,pose,level),part(new,pose,level)))
    stats={}
    for key,data in [('old',old),('new',new)]:
        stats[key] = {}
        for l in LEVELS:
            group=[details(data,p,l) for p in range(1,25)]
            paths=sum(len(r['missingPaths']) for r in group)
            flats=sum(r['flatCuts'] for r in group)
            openCuts=sum(r['unclosed'] for r in group)
            report=dict(vertices=sum(r['vertices'] for r in group),triangles=sum(r['triangles'] for r in group),
                        missingPaths=paths,pathsChecked=96,flatCuts=flats,unclosed=openCuts,cutsChecked=1440,
                        pose09=group[9]['farH']['area'])
            stats[key][l]=dict(report=report,rows=group)
            print(key,l,report,flush=True)
            if key=='new':
                assert paths==flats==openCuts==0
    result=dict(referenceSHA256=META['referenceSHA256'],sameFineAndStatic=True,
                progressPercent=list(range(15,86,5)),toeRadius=18,
                pose09Y100=trace(),lod=stats)
    (E/'connectivity.json').write_text(json.dumps(result,indent=1)+'\n')


if __name__=='__main__':
    run()
