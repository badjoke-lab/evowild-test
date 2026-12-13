"""Use the exact same renderer on a temporary index of half-pose volumes."""
import gzip
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from evidence import E, BG, GREEN, DIM, label, source


def capture(tmp):
    meta=json.loads((E.parent/'assets/voxels/index.json').read_text())
    audit=json.loads((E/'half-steps.json').read_text())
    shutil.copyfile(E.parent/'assets/voxels/idle.u8.gz',tmp/'idle.u8.gz')
    for i,p in enumerate(meta['poses'][1:]):
        path=E/'midpoints'/f'{i:02d}-half.u8.gz'
        raw=gzip.decompress(path.read_bytes())
        digest=hashlib.sha256(raw).hexdigest()
        assert digest==audit['poses'][2*i+1]['sha256']
        shutil.copyfile(path,tmp/path.name)
        meta['poses'][i+1]=dict(name=f'evaluation-{i:02d}.5',sha256=digest,file=path.name)
    meta['revision']='offline-half-step-probe'
    (tmp/'index.json').write_text(json.dumps(meta))
    here=Path(__file__).resolve().parent
    subprocess.run([sys.executable,here.parent/'v4.1/surface.py','--source',tmp,'--dest',tmp/'runtime'],check=True)
    subprocess.run(['node',here/'half_capture.mjs',tmp],check=True)


def sheets(tmp):
    report={}
    for view,name in [('side','側面'),('front','正面'),('rear','背面'),('quarter','斜め45°')]:
        # Keep the reaching fore toes and the iliac rim in the comparison.
        wide=view in ('side','quarter')
        box=(130,110,505,366) if wide else (238,110,402,366)
        cols=3 if wide else 4
        w=box[2]-box[0]
        page=Image.new('RGB',((2*w+12)*cols+12,24//cols*298+70),BG)
        label(page,18,12,name+'　/　各組の左が保存姿勢、右が中間時刻の検証用描画',22)
        report[view]=[]
        for i in range(24):
            x=12+i%cols*(2*w+12)
            y=62+i//cols*298
            path=tmp/f'{view}-{i}.png'
            half=Image.open(path).convert('RGB')
            images=[source('ik',view,i),half,source('ik',view,(i+1)%24)]
            masks=[np.asarray(im).any(axis=2) for im in images]
            assert all(m.any() for m in masks)
            report[view].append(dict(frame=i,mid=i+.5,to=(i+1)%24,
                halfCaptureSHA256=hashlib.sha256(path.read_bytes()).hexdigest(),
                halfSilhouetteXorOverUnion=[float((a^b).sum()/(a|b).sum()) for a,b in zip(masks,masks[1:])]))
            label(page,x,y,f'{i:02d}',18,GREEN)
            label(page,x+w,y,f'{i:02d}.5',18,DIM)
            for j in range(2):
                page.paste(images[j].crop(box),(x+j*w,y+30))
        page.save(E/f'half-{view}.png')
    (E/'half-renders.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        capture(Path(folder))
        sheets(Path(folder))
