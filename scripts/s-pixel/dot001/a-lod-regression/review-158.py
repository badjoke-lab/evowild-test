from pathlib import Path
import json,sys,collections
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import label
root=Path(sys.argv[1]); cache=Path(sys.argv[2])
out=root/'public/s-pixel-lab/dot001/a-lod-regression'
data=json.loads((out/'replay-158.json').read_text())
def pixels(k,f,suffix=''):
    return Image.open(cache/k/(str(f)+suffix+'.png')).convert('RGB')
def components(im):
    mask=np.asarray(im)[:,:,0]!=0
    a,_=label(mask,np.ones((3,3)))
    ids=np.argsort(np.bincount(a.ravel())[1:])[::-1]+1
    return mask,a==ids[0],a==ids[1] if len(ids)>1 else np.zeros_like(mask)
focus=(67,89,90,91,95,96,97,98,101,102,103,121,122,165)
contact=Image.new('RGB',(640,len(focus)*158),'#333')
draw=ImageDraw.Draw(contact); rows=[]
for i,(old,new) in enumerate(zip(*(p['ticks'] for p in data['pair']))):
    f=old['frame']
    om,_,osec=components(pixels('old',f,'-mask'))
    nm,nmain,nsec=components(pixels('new',f,'-mask'))
    assert om.sum()==old['area'] and nm.sum()==new['area']
    row=dict(frame=f,view=old['view'],lod=old['lod'],oldSecondary=int(osec.sum()),newSecondary=int(nsec.sum()),oldSecondaryJoined=int((osec&nmain).sum()),oldSecondaryStillSeparate=int((osec&nm&~nmain).sum()),identicalPNG=old['pngSHA256']==new['pngSHA256'])
    rows.append(row)
    if f in focus:
        j=focus.index(f); y,x=np.nonzero(om|nm)
        box=(max(0,x.min()-12),max(0,y.min()-12),x.max()+13,y.max()+13)
        for col,k in enumerate(('old','new')):
            tile=pixels(k,f).crop(box); tile.thumbnail((308,135))
            x=col*320; y=j*158
            contact.paste(tile,(x,y+20))
            draw.text((x+4,y+2),f'F{f:03d} {old["view"]} {old["lod"]} {k}',fill='white')
contact.save(out/'review-158.jpg',quality=88)
(out/'segmentation-158.json').write_text(json.dumps(rows,indent=1)+'\n')
for row in rows:
    if row['frame'] in focus: print(row)
