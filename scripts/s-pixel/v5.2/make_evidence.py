"""Render exact source-voxel side/end projections for the isolated v5.2 gate.

These are index-color voxel ray projections, NOT actual Ridge Oval gameplay frames.
"""
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
LAB = ROOT / "public/s-pixel-lab"
OLD = LAB / "v5.1/assets/voxels"
NEW = LAB / "v5.2/assets/voxels"
OUT = LAB / "v5.2/evidence"
OUT.mkdir(parents=True, exist_ok=True)
oldmeta = json.loads((OLD / "index.json").read_text())
newmeta = json.loads((NEW / "index.json").read_text())
assert len(newmeta["poses"]) == 1, "Run static gate before 24 poses"
assert oldmeta["shape"] == newmeta["shape"] == [128, 60, 283]
def load(folder, pose):
    raw = gzip.decompress((folder / pose["file"]).read_bytes())
    assert hashlib.sha256(raw).hexdigest() == pose["sha256"]
    return np.frombuffer(raw, dtype=np.uint8).reshape(oldmeta["shape"])
a = load(OLD, oldmeta["poses"][0])
b = load(NEW, newmeta["poses"][0])
palette = np.array([tuple(bytes.fromhex(c.lstrip("#"))) for c in oldmeta["palette"]], dtype=np.uint8)

def projection(vol, axis, reverse):
    # Axis 1=depth (side); axis 2=longitudinal (head/end).
    if reverse:
        vol = np.flip(vol, axis=axis)
    present = vol != 0
    first = present.argmax(axis=axis)
    vals = np.take_along_axis(vol, np.expand_dims(first, axis), axis=axis).squeeze(axis)
    vals[~present.any(axis=axis)] = 0
    return np.flipud(vals)

def pimage(v, scale):
    rgb = palette[v].copy()
    rgb[v == 0] = [12, 19, 29]
    image = Image.fromarray(rgb, mode="RGB")
    return image.resize((image.width*scale,image.height*scale),Image.Resampling.NEAREST)

cases = [
    ("SIDE +Z", 1, True, 3),
    ("SIDE -Z", 1, False, 3),
    ("FRONT -X", 2, False, 4),
    ("REAR +X", 2, True, 4),
]
W,H = 1920,1690
im = Image.new("RGB",(W,H),(14,23,33))
draw = ImageDraw.Draw(im)
font_path="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
font=ImageFont.truetype(font_path,18)
small=ImageFont.truetype(font_path,15)
draw.text((28,15),"S-type v5.1 -> v5.2 / EXACT 128-layer index-voxel projections",font=font,fill="white")
draw.text((28,43),"Not game WebGL captures. No AA, no fabricated shading. Static idle pose only.",font=small,fill=(187,200,211))
summary = {"source":"saved v5.1 static indexed voxel volume",
           "candidate":"v5.2 limited cleanup on same voxel grid",
           "rendering":"native 128-layer first-occupied indexed-color projections, NOT game WebGL",
           "referenceQualified":False,"conditions":[]}
for i,(name,axis,reverse,scale) in enumerate(cases):
    old=projection(a,axis,reverse)
    new=projection(b,axis,reverse)
    oldsolid=old!=0; newsolid=new!=0
    union=(oldsolid|newsolid).sum()
    intersection=(oldsolid&newsolid).sum()
    overlap=float(intersection/union) if union else 1.0
    changed=int((old!=new).sum())
    oldImage=pimage(old,scale)
    newImage=pimage(new,scale)
    y=100+i*352
    draw.text((22,y),f"{name}: changed projected pixels={changed}, silhouette IoU={overlap:.5f}",font=font,fill="white")
    im.paste(oldImage,(28,y+35))
    im.paste(newImage,(980,y+35))
    draw.text((28,y+30),"v5.1",font=small,fill=(216,229,239))
    draw.text((980,y+30),"v5.2",font=small,fill=(216,229,239))
    summary["conditions"].append({"view":name,"projectedChangedPixels":changed,
                                  "silhouetteIoU":overlap,"raster":list(old.shape)})
    print(name,changed,overlap,flush=True)
im.save(OUT/"voxel-ray-comparison.png",optimize=True)
(OUT/"projection-summary.json").write_text(json.dumps(summary,indent=2)+"\n")
