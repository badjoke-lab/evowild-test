"""Independent fixed-phase and best-frame sagittal 2-D joint-shape audit.

From the project root (provide the Plate 626 annotation JSON and the 002 pose
manifest at their exact experiment revisions; the stock IK2 source is on base):
 DATA=public/s-pixel-lab/dot003/joint-gallop
 python scripts/s-pixel/dot003/joint-gallop/independent_qa.py \
  --photo "$DATA/source626.json" --baseline . \
  --batch002 /checkout-batch002/public/s-pixel-lab/dot002/b-horse-gait/poses/index.json \
  --exact-probe "$DATA/keyframes.json" --candidate "$DATA/cyclic-fit.json" \
  --baked "$DATA/poses/index.json" > "$DATA/independent-qa.json"
"""
import argparse, json, sys, pathlib, numpy as np, math, hashlib, gzip

ap=argparse.ArgumentParser()
ap.add_argument('--photo',type=pathlib.Path,required=True)
ap.add_argument('--baseline',type=pathlib.Path,required=True)
ap.add_argument('--batch002',type=pathlib.Path,required=True)
ap.add_argument('--candidate',type=pathlib.Path)
ap.add_argument('--baked',type=pathlib.Path,help='Verify actual baked manifest and decompressed payloads against the selected cyclic candidate')
ap.add_argument('--exact-probe',type=pathlib.Path,help='B pre-bake, continuous stand-alone target-phase chains; not the 24-key cycle')
ap.add_argument('--keys',nargs=4,type=int,default=[3,11,14,16])
args=ap.parse_args()
legs=['nearF','farF','nearH','farH']
pics=[3,8,10,11]
root=(args.baseline/'scripts/s-pixel/reference-v4-gait-ik2').resolve()
sys.path.insert(0,str(root))
import cycle
original=[]
for i in range(24):
    maps,feet=cycle.rig(i)
    original.append({name:{'joints':cycle.joints(maps,name).tolist(),'toe':feet[name]['toe'],'contact':feet[name]['contact']} for name in legs})
assert len(original)==24
def get(path):
    d=json.loads(path.read_text())
    rows=d.get('poses', d.get('frames',d.get('keys',d))) if type(d)==dict else d
    if len(rows)==25: rows=rows[1:]
    assert len(rows)==24,(path,len(rows))
    return [row.get('feet',row) for row in rows]
models={'original134a':original,'batch002':get(args.batch002)}
if args.candidate: models['candidate003']=get(args.candidate)
assert all(all(set(legs)<=row.keys() for row in q) for q in models.values())
photo={x['frame']:x for x in json.loads(args.photo.read_text())['frames']}
def normalize(x,sgn):
    x=np.asarray(x,float)*np.asarray(sgn)
    length=np.linalg.norm(np.diff(x,axis=0),axis=1).sum()
    assert length>0
    return (x-x[0])/length
def turns(x):
    u=np.diff(x,axis=0)
    a=np.arctan2(u[:,1],u[:,0])
    return np.degrees(np.angle(np.exp(1j*np.diff(a))))
def score(p,model,i):
    legscores={}
    for k in legs:
        target=photo[p]['paws'][k]['chainPx']
        if any(x is None for x in target): continue
        observed=normalize(target,[1,-1])
        feet=model[i][k]
        synthetic=normalize(feet['joints'],[-1,-1]) # S local rig travels toward −X; photographic horse toward +X.
        signed=turns(observed); actual=turns(synthetic)
        errors=abs(np.degrees(np.angle(np.exp(1j*np.radians(actual-signed)))))
        distances=np.linalg.norm(synthetic[1:]-observed[1:],axis=1)
        legscores[k]={'photoSignedTurnsDeg':signed.tolist(),'rigSignedTurnsDeg':actual.tolist(),
          'angleAbsCircularErrorsDeg':errors.tolist(),'jointDistancesNormalized':distances.tolist(),
          'photoChainNormalized':observed.tolist(),'rigChainNormalized':synthetic.tolist()}
    a=np.concatenate([v['angleAbsCircularErrorsDeg'] for v in legscores.values()])
    x=np.concatenate([v['jointDistancesNormalized'] for v in legscores.values()])
    return {'key0':i,'angleMAEDeg':float(a.mean()),'jointRMSE':float(np.sqrt(np.mean(x*x))),'legs':legscores}
out={'method':{'samePhaseKey0':dict(zip(pics,args.keys)),'normalization':'per-chain summed projected segment lengths, origin at root, +x forward +y up; S rig uses −x forward, −y up.',
    'angles':'signed successive sagittal turns with circular absolute error (first = elbow/stifle, second = carpus/hock).',
    'caution':'Projection/visual landmarks have uncertainty including near/far correspondence. Photo distal hoof proxy is mapped to S ankle for the primary shape comparison, not a homologous 3D joint. Score whole four-leg pose, no per-leg phase cherry-picking.',
    'bestFrame':'Independently find each whole-pose best among the same 24 key poses for each metric; supplementary, not timing.',
    'provenance':'Original chains recomputed with cycle.joints(cycle.rig). 002 chains from its baked pose receipt.'},'frames':{}}
for p,i in zip(pics,args.keys):
    out['frames'][p]={}
    for name,model in models.items():
        rows=[score(p,model,j) for j in range(24)]
        a=min(rows,key=lambda x:x['angleMAEDeg']); x=min(rows,key=lambda x:x['jointRMSE'])
        out['frames'][p][name]={'samePhase':rows[i],
          'best24Angle':{k:a[k] for k in ['key0','angleMAEDeg','jointRMSE']},
          'best24Joint':{k:x[k] for k in ['key0','angleMAEDeg','jointRMSE']}}
if 'candidate003' in models:
    def better(r,v,phase,metric):
        return r['candidate003'][phase][metric]<r[v][phase][metric]
    out['afterGate']={str(p):{'samePhaseWinsBothMetricsVsBothPrior':all(better(out['frames'][p],v,'samePhase',m) for v in ['original134a','batch002'] for m in ['angleMAEDeg','jointRMSE']),
        'best24WinsBothMetricsVsBothPrior':all(better(out['frames'][p],v,k,m) for v in ['original134a','batch002'] for k,m in [('best24Angle','angleMAEDeg'),('best24Joint','jointRMSE')])} for p in pics}
if args.candidate:
    gait={}
    for name,model in models.items():
        stat={}
        flight=[]
        for i,frame in enumerate(model):
            if all(model[i][l].get('contact') is False for l in legs): flight.append(i)
        for l in legs:
            seq=[row[l] for row in model]
            chain=np.asarray([x['joints'] for x in seq]); lengths=np.linalg.norm(np.diff(chain,axis=1),axis=2)
            axis=np.degrees(np.arctan2(np.diff(chain,axis=1)[:,:,1],np.diff(chain,axis=1)[:,:,0]))
            axischange=abs(np.degrees(np.angle(np.exp(1j*np.radians(np.roll(axis,-1,axis=0)-axis)))))
            angle=np.asarray([turns(row) for row in chain]); change=abs(np.degrees(np.angle(np.exp(1j*np.radians(np.roll(angle,-1,axis=0)-angle)))))
            toes=np.asarray([row['toe'] for row in seq]); bound=[i for i,x in enumerate(seq) if x.get('contact') is True]
            # Select the first key after the largest circular gap, then unwrap the single stance run.
            if bound:
                pivot=int(np.argmax([(bound[(i+1)%len(bound)]-b)%24 for i,b in enumerate(bound)]))
                start=bound[(pivot+1)%len(bound)]; unwrapped=np.array([i+24 if i<start else i for i in bound])
                locked=toes[bound,0]-unwrapped*cycle.original.STRIDE/24 

            else: locked=np.array([])
            worst=int(np.unravel_index(np.argmax(change),change.shape)[0])
            stat[l]={'contactKey0':bound,'boneLengthRatioRange':[float((lengths/np.median(lengths,axis=0)).min()),float((lengths/np.median(lengths,axis=0)).max())],
              'maxInteriorTurnDeltaDegPerKey':float(change.max()),'largestTurnFromKey0':worst,'largestTurnToKey0':(worst+1)%24,'seamTurnDeltaDeg':change[-1].tolist(),'maxSegmentAxisDeltaDegPerKey':float(axischange.max()),'seamSegmentAxisDeltaDeg':axischange[-1].tolist(),
              'maxAnchorStep':float(np.linalg.norm(np.roll(chain[:,0],-1,axis=0)-chain[:,0],axis=1).max()),
              'plantedWorldToeXRangeRigUnits':float(np.ptp(locked)) if locked.size else None}
        gait[name]={'flightKey0':flight,'limbs':stat}
    out['gaitAudit']=gait
    # Sensitivity only, not confidence intervals: perturb clicked landmarks, retaining the fixed side assignment.
    rng=np.random.default_rng(626003)
    def noise_scores(p,pose,noise):
        joints=[]; angles=[]
        for l,e in noise.items():
            photo_xy=np.array(photo[p]['paws'][l]['chainPx'])*np.array([1,-1])+e
            loc=(photo_xy-photo_xy[:,:1])/np.linalg.norm(np.diff(photo_xy,axis=1),axis=2).sum(axis=1)[:,None,None]
            model=normalize(pose[l]['joints'],[-1,-1])
            joints.append(np.sum((loc[:,1:]-model[None,1:])**2,axis=2))
            dirs=np.diff(loc,axis=1)
            deg=np.degrees(np.angle(np.exp(1j*np.diff(np.arctan2(dirs[:,:,1],dirs[:,:,0]),axis=1))))
            angles.append(abs(np.degrees(np.angle(np.exp(1j*np.radians(deg-turns(model)))))))
        return np.stack((np.mean(np.concatenate(angles,axis=1),axis=1),np.sqrt(np.mean(np.concatenate(joints,axis=1),axis=1))),axis=1)
    sim={}
    for p,i in zip(pics,args.keys):
        sim[p]={}
        for sigma in (3,6):
            noise={l:rng.normal(0,sigma,(500,4,2)) for l in legs if all(x is not None for x in photo[p]['paws'][l]['chainPx'])}
            t={k:noise_scores(p,v[i],noise) for k,v in models.items()}
            win=(t['candidate003']<t['original134a'])&(t['candidate003']<t['batch002'])
            sim[p][sigma]={'bothMetricsVsBothWins':int(win.all(axis=1).sum()),'of':len(win)}
    out['clickedPointSensitivity']={'method':'500 synthetic iid Gaussian perturbation trials per photo at 3px and 6px standard deviations on 1200px NGA plate, fixed limb identities. Not confidence intervals; systematic landmark bias and occlusion remain.', 'results':sim}

if args.exact_probe:
    probes=json.loads(args.exact_probe.read_text())
    out['continuousTargetPhasePreBake']={}
    for p in pics:
        rows={r['limb']:r for r in probes if r['photo']==p}
        assert set(rows)==set(legs)
        ans={'sourcePosition':(p-1)*24/15}
        for m,field in [('original134a','oldChain'),('batch002','batch002Chain'),('candidate003','newChain')]:
            q=score(p,[{k:{'joints':row[field]} for k,row in rows.items()}],0)
            del q['key0']; ans[m]=q
        ans['candidateImprovesBothVsBoth']=all(ans['candidate003'][metric]<ans[m][metric] for m in ['original134a','batch002'] for metric in ['angleMAEDeg','jointRMSE'])
        out['continuousTargetPhasePreBake'][p]=ans
if args.baked:
    manifest=json.loads(args.baked.read_text())
    entries=manifest['poses']
    assert len(entries)==25
    base_path=args.baseline/'public/s-pixel-lab/reference-v4-gait-ik2/assets/voxels/index.json'
    original_manifest=json.loads(base_path.read_text())
    original_idle=original_manifest['poses'][0]
    dimensions=manifest['shape']; assert dimensions[0]==128
    for k in ('shape','palette','order','stride','period','originXYZ','stepXYZ','referenceSHA256'):
        assert manifest[k]==original_manifest[k],k
    observed=[]; max_delta=0.
    for i,v in enumerate(entries):
        asset=args.baked.parent/v['file']
        raw=gzip.decompress(asset.read_bytes())
        assert len(raw)==math.prod(dimensions),asset
        assert hashlib.sha256(raw).hexdigest()==v['sha256'],asset
        observed.append(v['sha256'])
        if i==0:
            assert v['sha256']==original_idle['sha256']
            assert asset.read_bytes()==(base_path.parent/original_idle['file']).read_bytes()
        elif args.candidate:
            exp=models['candidate003'][i-1]
            for k in legs:
                assert exp[k]['contact']==v['feet'][k]['contact'],(i,k,'contact')
                for field in ('joints','toe'):
                    max_delta=max(max_delta,float(np.max(abs(np.asarray(exp[k][field])-v['feet'][k][field]))))
    assert len(set(observed))==len(observed),'duplicate running voxel payload'
    assert max_delta<1e-8,max_delta
    out['bakedManifestAudit']={'sha256':hashlib.sha256(args.baked.read_bytes()).hexdigest(),'assetCount':len(entries),'uniqueVoxelPayloads':len(set(observed)),'idleCompressedBytesEqualToOriginal':True,'cyclicCandidateVsBakedMaxJointOrToeDelta':max_delta,'voxelShapeYZX':dimensions,'paletteAndGeometryFrameEqualToOriginal':True}
out['inputSha256']={k:hashlib.sha256(path.read_bytes()).hexdigest() for k,path in [('plate626',args.photo),('batch002Manifest',args.batch002),('selectedCyclicPlan',args.candidate),('preBakeProbes',args.exact_probe),('bakedManifest',args.baked)] if path}
print(json.dumps(out,ensure_ascii=False,indent=2))
