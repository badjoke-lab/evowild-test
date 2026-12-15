#!/usr/bin/env python3
"""Re-audit immutable Ridge One capture records; this does not replay WebGL."""
import argparse, csv, hashlib, io, json, pathlib
from collections import Counter
BASE = '134a7307dcd13c1f159c050a718193b6da6cbcfa'
EXPECTED_ORIGINAL = '93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6'
EVIDENCE = 'public/s-pixel-lab/r4-ik2-lod-hindleg/evidence'
ORIGINAL = 'art/s-creature/references/00_s_type_modeling_image_v1.png'
KEYS = ('frame','pose','game_ms','view','lod','engineSHA256','drawSHA256','poseSHA256')
FOCUS = (67,95,96,97,98)
def digest(raw):
    return hashlib.sha256(raw).hexdigest()
def audit(load):
    run_raw = load(EVIDENCE+'/run.json')
    csv_raw = load(EVIDENCE+'/frames.csv')
    origin = digest(load(ORIGINAL))
    assert origin == EXPECTED_ORIGINAL
    packet = json.loads(run_raw)
    old,new = sorted(packet['pair'],key=lambda e:e['key'],reverse=True)
    assert [old['key'],new['key']] == ['old','new']
    assert not old['errors'] and not new['errors']
    ot,nt = old['ticks'],new['ticks']
    rows = list(csv.DictReader(io.StringIO(csv_raw.decode('utf-8'))))
    assert [int(r['frame']) for r in rows] == list(range(-90,180))
    assert len(ot) == len(nt) == len(rows)
    focus = {}
    large = {'old':[],'new':[],'fineNew':[]}
    transitions = []
    unchanged = Counter()
    counts = Counter()
    xor = {k:[0,0] for k in ('allXor','topXor','leftXor','rightFootXor','hipXor')}
    for i,(a,b,r) in enumerate(zip(ot,nt,rows)):
        frame=int(r['frame'])
        assert frame==a['frame']==b['frame'] and all(a[k]==b[k] for k in KEYS)
        assert a['lod']==r['lod'] and a['view']==r['view'] and a['pose']==int(r['pose'])
        assert a['gl']==b['gl']==0 and a['area']>0 and b['area']>0
        png_same=(a['pngSHA256']==b['pngSHA256'])
        mask_same=(a['maskSHA256']==b['maskSHA256'])
        assert png_same==(r['identicalPNG']=='True')
        if a['lod'] in ('fine','sprite'): assert png_same and mask_same
        if i and (nt[i-1]['lod']!=b['lod']): transitions.append({'frame':frame,'from':nt[i-1]['lod'],'to':b['lod']})
        if frame<0: continue
        counts[b['lod']]+=1
        unchanged[b['lod']]+=int(png_same and mask_same)
        second=[int(r[x+'SecondPx']) for x in ('old','new')]
        if b['lod'] in ('mid','race'):
            for variant,n in zip(('old','new'),second):
                if n>=30: large[variant].append(frame)
            for k,v in xor.items():
                if r['old_'+k] and r['new_'+k]:
                    v[0]+=int(r['old_'+k]); v[1]+=int(r['new_'+k])
        elif b['lod']=='fine' and second[1]>=30:
            large['fineNew'].append({'frame':frame,'pixels':second[1]})
        if frame in FOCUS:
            focus[str(frame)]={'view':b['view'],'pose':b['pose'],'lod':b['lod'],'seconds':r['gameSeconds'],
                'secondComponentsPx': second,'oldGapPx':float(r['oldNearestPx']),
                'oldRegionNowConnectedPx':int(r['oldSecondInNewBodyPx']),
                'oldRegionStillSeparatePx':int(r['oldSecondStillSeparatePx'])}
    assert set(focus)==set(map(str,FOCUS))
    for f in ('95','96'):
        assert focus[f]['oldGapPx']==11 and focus[f]['oldRegionStillSeparatePx']==0
    assert not large['new'], 'Published capture contains a new >=30 px mid/race component'
    receipts={}
    for version in [old,new]:
        for entry in version['assets']:
            f='public/'+entry['file'].lstrip('/')
            if f not in receipts: receipts[f]=digest(load(f))
            assert receipts[f] == entry['sha256'], f
    return {'baseline':BASE,'conclusion':'HOLD','freshReplay':False,
      'sourceHashes':{'run':digest(run_raw),'frames':digest(csv_raw),'original':origin,
          'focusImage':digest(load(EVIDENCE+'/F095-F096.png')),'video':digest(load(EVIDENCE+'/race-follow.mp4'))},
      'recordedChecks':{'engineAndCameraHashesEqual':180,'approachHashesEqual':90,
          'webglErrorsInBothPublishedLogs':0,'recordedLodCounts':dict(counts),
          'identicalImageAndMaskByLod':dict(unchanged),'previewCsvMidRaceLargeComponentCounts':[len(large['old']),len(large['new'])],
          'remainingFineLargeComponents':large['fineNew'],'transitions':transitions,
          'focus':focus,'windowXorVersusFineOldNew':xor,'assetReceiptHashes':receipts}}
def main():
    p=argparse.ArgumentParser()
    p.add_argument('checkout',type=pathlib.Path,help='Detached checkout of '+BASE)
    args=p.parse_args()
    print(json.dumps(audit(lambda name:(args.checkout/name).read_bytes()),indent=2))
if __name__=='__main__': main()
