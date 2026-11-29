"""Render reference-versus-actual 128-layer voxel candidates at registered world coordinates.

The voxel views are literal indexed-volume ray projections, NOT browser WebGL
or Ridge Oval captures. One idle pose, before any 24-pose propagation.
"""
import gzip, hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[3]
LAB=ROOT/"public/s-pixel-lab"
SRC=LAB/"v5.1/assets/voxels"
BASE=LAB/"v5.3"
EVID=BASE/"evidence"
META=json.loads((SRC/"index.json").read_text())
CANON=ROOT/"art/s-creature/references/00_s_type_modeling_image_v1.png"
def get(where):
    idx=json.loads((where/"index.json").read_text())
    pose=idx["poses"][0]
    raw=gzip.decompress((where/pose["file"]).read_bytes())
    assert hashlib.sha256(raw).hexdigest()==pose["sha256"]
    return np.frombuffer(raw,np.uint8).reshape(idx["shape"])
vol={"v5.1":get(SRC),"E":get(BASE/"E/assets/voxels"),"F":get(BASE/"F/assets/voxels")}
palette=np.array([tuple(bytes.fromhex(s.strip("#"))) for s in META["palette"]],np.uint8)
def projection(v,axis,reverse):
    vv=np.flip(v,axis=axis) if reverse else v
    occupied=vv!=0
    index=occupied.argmax(axis=axis)
    selected=np.take_along_axis(vv,np.expand_dims(index,axis),axis=axis).squeeze(axis)
    selected[~occupied.any(axis=axis)]=0
    return np.flipud(selected)

def pretty(arr,scale=3):
    rgb=palette[arr].copy()
    rgb[arr==0]=[13,21,30]
    return Image.fromarray(rgb).resize((arr.shape[1]*scale,arr.shape[0]*scale),Image.Resampling.NEAREST)

# The reference is shown unwarped at the same physical X/Y axes used by the
# canonical authoring script. The source ink is not the model and not a 3D truth.
ref=Image.open(CANON).convert("RGB")
font_path="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
font=ImageFont.truetype(font_path,18)
small=ImageFont.truetype(font_path,13)

cardW=760
W=cardW*4
H=1250
sheet=Image.new("RGB",(W,H),(17,26,36))
draw=ImageDraw.Draw(sheet)
draw.text((20,12),"S-type v5.3: CANONICAL SIDE / v5.1 / actual anatomical voxel deformation trials",font=font,fill="white")
draw.text((20,41),"No GLB. No game/WebGL capture. 128-layer source grid. Static only; no approval implied.",font=small,fill="#b9cad8")
labels=["CANONICAL ART","v5.1","E / original belly 75%","F / original belly 100%"]
for k,name in enumerate(labels):
    left=k*cardW
    draw.text((left+12,86),name,font=font,fill="white")
    if k==0:
        image=ref.crop((0,0,752,500))
        sheet.paste(image,(left+5,126))
    else:
        vals=projection(vol[name.split(" /")[0] if k>=2 else name],1,True)
        rgb=palette[vals].copy()
        rgb[vals==0]=[17,26,36]
        # Map source [y,z,x] cells to canonical integer coordinates.
        x=np.arange(752,dtype=np.float32)
        y=np.arange(500,dtype=np.float32)
        xi=np.clip(np.rint((x+35)/3-.5).astype(int),0,282)
        yi=np.clip(np.rint((502-y)/3.625-.5).astype(int),0,127)
        # projection() is flipped to visual top-down; invert again here.
        rgb=palette[vals[::-1]][yi[:,None],xi[None,:]]
        rgb=rgb.copy()
        rgb[vals[::-1][yi[:,None],xi[None,:]]==0]=[17,26,36]
        image=Image.fromarray(rgb)
        sheet.paste(image,(left+5,126))
draw.text((16,656),"FRONT: v5.1 / E / F (same voxel-camera and scale)",font=font,fill="white")
draw.text((1530,656),"REAR: v5.1 / E / F (same voxel-camera and scale)",font=font,fill="white")
for k,key in enumerate(("v5.1","E","F")):
    front=pretty(projection(vol[key],2,False),4)
    rear=pretty(projection(vol[key],2,True),4)
    xx=k*240+100
    sheet.paste(front,(xx,720))
    xxr=1530+k*240+100
    sheet.paste(rear,(xxr,720))
    draw.text((xx,691),key,font=small,fill="white")
    draw.text((xxr,691),key,font=small,fill="white")
# Create measured comparisons, not claims of aesthetic superiority.
report={"baseline":"v5.1","reference":"canonical PNG shown unwarped in side panel",
        "source":"same 128-layer uint8 grid, no mesh, static 1 pose",
        "screenMeasurement":False,"versions":{}}
old=vol["v5.1"]
for key in ("E","F"):
    v=vol[key]
    stats={"changedVoxelCells":int((v!=old).sum()),
           "added":int(((old==0)&(v!=0)).sum()),
           "removed":int(((old!=0)&(v==0)).sum()),
           "views":{}}
    for name,axis,reverse in (("side_plus",1,True),("side_minus",1,False),("front",2,False),("rear",2,True)):
        a=projection(old,axis,reverse)
        b=projection(v,axis,reverse)
        overlap=np.logical_and(a!=0,b!=0).sum()
        union=np.logical_or(a!=0,b!=0).sum()
        stats["views"][name]={"colorPixelsChanged":int((a!=b).sum()),
                "silhouetteIoUVersusOld":float(overlap/union) if union else 1}
    report["versions"][key]=stats
EVID.mkdir(parents=True,exist_ok=True)
sheet.save(EVID/"reference-and-outline-candidates.png",optimize=True)
(EVID/"outline-projection-stats.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2),flush=True)
