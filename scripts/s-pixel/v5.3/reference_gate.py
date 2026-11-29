"""Diagnostic only: registered side silhouette of original S drawing vs v5.1.

This never edits the model. It tests whether canonical side reference can
reliably constrain torso anatomy, with no made-up image or alternate 3D route.
"""
from pathlib import Path
import gzip, hashlib, json
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as ndi

ROOT=Path(__file__).resolve().parents[3]
LAB=ROOT/"public/s-pixel-lab"
SRC=LAB/"v5.1/assets/voxels"
ART=ROOT/"art/s-creature/references/00_s_type_modeling_image_v1.png"
OUT=LAB/"v5.3/evidence"
meta=json.loads((SRC/"index.json").read_text())
p=meta["poses"][0]
raw=gzip.decompress((SRC/p["file"]).read_bytes())
assert hashlib.sha256(raw).hexdigest()==p["sha256"]
src=np.frombuffer(raw,np.uint8).reshape(meta["shape"])
assert hashlib.sha256(ART.read_bytes()).hexdigest()=="93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6"
ref=np.asarray(Image.open(ART).convert("RGB"),dtype=np.float32)
x0,x1=240,570
y0,y1=202,342
yy=np.arange(y0,y1,dtype=np.int32)
xx=np.arange(x0,x1,dtype=np.int32)
rgb=ref[yy[:,None],xx[None,:],:]
bg=np.median(ref[yy[:,None],np.arange(12,32)[None,:],:],axis=1)
dist=np.linalg.norm(rgb-bg[:,None,:],axis=2)
# These are diagnostic thresholds, NOT assumed pixel-perfect ground truth.
body=(dist>27)&(rgb.mean(axis=2)<246)
body=ndi.binary_closing(body,structure=np.ones((5,5)))
body=ndi.binary_fill_holes(body)
labels,n=ndi.label(body)
sizes=np.bincount(labels.ravel())
sizes[0]=0
if n>0: body=labels==sizes.argmax()
old=src.any(axis=1)
iy=np.clip(np.rint((502-yy)/3.625-.5).astype(int),0,127)
ix=np.clip(np.rint((xx+35)/3-.5).astype(int),0,282)
silhouette=old[iy[:,None],ix[None,:]]

# Paint overlays from the genuine original RGB + registered source volume.
out=np.asarray(rgb,np.uint8).copy()
missing=body & ~silhouette
extra=silhouette & ~body
agree=body&silhouette
out[missing]=[69,143,253]     # reference-only area
out[extra]=[251,69,78]       # voxel-only area
out[agree]=[49,154,100]
native=Image.fromarray(np.asarray(rgb,np.uint8))
mask=Image.fromarray(out)
front=np.full_like(out,248,dtype=np.uint8)
front[body]=[50,75,92]
front[~body]=[245,245,245]
window=Image.new("RGB",(1010,510),(18,27,37))
for image,x,title in ((native,8,"CANONICAL crop"),(Image.fromarray(front),345,"Segmentation diagnostic"),(mask,682,"Overlap: green=both blue=art red=voxel")):
    window.paste(image,(x,80))
    ImageDraw.Draw(window).text((x,55),title,fill="white")
stats={"roi":[x0,y0,x1,y1],"threshold":"RGB distance from x12:32 per-y background >27; close5; fill holes; largest component",
       "referencePixels":int(body.sum()),"sourcePixels":int(silhouette.sum()),
       "common":int(agree.sum()),"artOnly":int(missing.sum()),"voxelOnly":int(extra.sum()),
       "intersectionOverUnion":float(agree.sum()/max(1,(body|silhouette).sum())),
       "columns":[]}
for x in (260,280,300,320,350,380,410,440,470,500,530,555):
    t=x-x0
    artY=np.flatnonzero(body[:,t])+y0
    voxY=np.flatnonzero(silhouette[:,t])+y0
    stats["columns"].append({"x":x,"referenceRange":[int(artY.min()),int(artY.max())] if artY.size else None,
                            "voxelRange":[int(voxY.min()),int(voxY.max())] if voxY.size else None})
OUT.mkdir(parents=True,exist_ok=True)
window.save(OUT/"side-silhouette-diagnostic.png")
(OUT/"side-silhouette-diagnostic.json").write_text(json.dumps(stats,indent=2)+"\n")
print(json.dumps(stats,indent=2),flush=True)
