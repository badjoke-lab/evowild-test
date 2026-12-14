"""Rebuild only the absent far LODs, never write into either reference package."""
from pathlib import Path
import argparse
import gzip
import json
import shutil
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'v3'))
from directions import publish, describe, input_hash, recipe_hash
from volume import LAB, ROOT, sha, unpack_atlas

DEST = LAB / 'r4-ik2-ridge-one'
REF = '93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6'


def prepare(key, revision, build):
    src = LAB / revision / 'assets'
    dst = DEST / key
    index = src / 'voxels/index.json'
    meta = json.loads(index.read_text())
    manifest = json.loads((src / 'manifest.json').read_text())
    runtime = json.loads((src / 'runtime/index.json').read_text())
    assert meta['referenceSHA256'] == REF == sha((ROOT / meta['reference']).read_bytes())
    assert runtime['sourceIndexSHA256'] == sha(index.read_bytes())
    assert meta['shape'] == [128,60,283]
    assert meta['frames'] == manifest['frames'] == 24 and len(meta['poses']) == 25
    assert meta['stride'] == manifest['stride'] == 558
    assert meta['palette'] == manifest['palette']
    for i, pose in enumerate(meta['poses']):
        source = gzip.decompress((src / 'voxels' / pose['file']).read_bytes())
        assert sha(source) == pose['sha256'] == runtime['sourcePoseSHA256'][i]
        stack = manifest['poses'][i]
        assert stack['name'] == pose['name'] and stack['feet'] == pose['feet']
        assert unpack_atlas(src, stack, 128, meta['shape']).tobytes() == source
    if build:
        with tempfile.TemporaryDirectory() as d:
            work = Path(d)
            for name in ('manifest.json', 'stack-128'):
                (work / name).symlink_to(src / name)
            publish(work, True)
            dst.mkdir(parents=True, exist_ok=True)
            for item in work.glob('angles-*'):
                shutil.copytree(item, dst / item.name, dirs_exist_ok=True)
            shutil.copyfile(work / 'directions.json', dst / 'directions.json')
    info = json.loads((dst / 'directions.json').read_text())
    assert info['stack128SHA256'] == input_hash(src) and info['recipeSHA256'] == recipe_hash()
    assert info['index'].startswith('angles-')
    for field, value in describe((dst / info['index']).parent).items():
        assert value == info[field]
    files = ['voxels/index.json','runtime/geometry.gz','runtime/paint.gz','runtime/index.json','manifest.json']
    return dict(revision=revision, sourceSHA256={f:sha((src/f).read_bytes()) for f in files},
                reference=REF, stack128SHA256=info['stack128SHA256'], sourcePoseSHA256=runtime['sourcePoseSHA256'],
                directionsSHA256=sha((dst/'directions.json').read_bytes()), samples=info['samples'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--build', action='store_true')
    args = parser.parse_args()
    results = {}
    for key, revision in [('ik1','reference-v4-gait-ik'),('ik2','reference-v4-gait-ik2')]:
        results[key] = prepare(key,revision,args.build)
        print(key, 'verified', flush=True)
    assert results['ik1']['sourcePoseSHA256'][0] == results['ik2']['sourcePoseSHA256'][0]
    (DEST/'evidence').mkdir(exist_ok=True)
    (DEST/'evidence/sources.json').write_text(json.dumps(results,indent=2)+'\n')
