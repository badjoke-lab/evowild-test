"""Exact changed-cell ledger and measured, occupancy-only groove sections."""
import gzip,json
import numpy as np
from PIL import Image,ImageDraw,ImageFont
import sculpt
OUT=sculpt.DEST/'evidence'
def vol(p):return np.frombuffer(gzip.decompress(p.read_bytes()),np.uint8).reshape(sculpt.META['shape'])
a=vol(sculpt.SRC/'assets/voxels/idle.u8.gz');b=vol(sculpt.DEST/'assets/voxels/idle.u8.gz')
regions=vol(OUT/'edit-regions.u8.gz');changed=np.flatnonzero(a.ravel()!=b.ravel())
ledger=np.column_stack([changed,a.ravel()[changed],b.ravel()[changed],regions.ravel()[changed]]).astype('<u4')
(OUT/'cell-changes.u32.gz').write_bytes(gzip.compress(ledger.tobytes(),mtime=0))
(OUT/'cell-change-format.json').write_text(json.dumps({
 'file':'cell-changes.u32.gz','dtype':'little-endian uint32','shape':list(ledger.shape),
 'columns':['C-order flat index in [128,60,283]','R2 palette index','R3 palette index','last authored region'],
 'regions':{'1':'scapular faces','2':'costal vault','3':'humerus and forearm','4':'pelvis thigh knee',
 '5':'scapular overlaps','6':'thoracic grooves','7':'root and elbow rebates','8':'iliac femoral rebate'},
 'unchangedCellsOmitted':True},indent=2)+'\n')
layers=[]
for iy in range(128):
 layers.append({'layer':iy,'PNG_y':float(sculpt.Y[iy,0,0]),**sculpt.difference(a[iy],b[iy])})
(OUT/'layer-changes.json').write_text(json.dumps(layers,indent=2)+'\n')

# Compare the rounded sections immediately before / after geometric rebates.
# This diagnostic does not become an asset or a different renderer.
grooves=sculpt.SPEC['grooves'];sculpt.SPEC['grooves']=[]
pre,*_=sculpt.revise(a,vol(OUT/'protected-mask.u8.gz')>0)
sculpt.SPEC['grooves']=grooves
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
im=Image.new('RGB',(1380,100+len(grooves)*220),'#17242c');draw=ImageDraw.Draw(im)
def text(x,y,t,size=20):draw.text((x,y),t,font=ImageFont.truetype(font,size),fill='white')
text(16,10,'溝の実セル検証 / 外側端の横断プロファイル',28)
text(16,52,'灰：R2　青：丸みの断面編集後・溝を削る前　緑：最終R3　縦軸は実セル外端の深さ',18)
samples=[]
def outer(v):
 depth=np.max(np.where((v>0)&(sculpt.Z>0),sculpt.Z,0),axis=1)
 return np.where(depth>0,depth+1.5,0)
depths=[outer(v) for v in [a,pre,b]]
for j,p in enumerate(grooves):
 mid=p['points'][len(p['points'])//2];x,y=sculpt.local(p['frame'] if p['frame']=='barrel' else 'near'+p['frame'])
 iy,ix=np.unravel_index(np.argmin((x-mid[0])**2+(y-mid[1])**2),x.shape)
 start=max(0,ix-10);end=min(x.shape[1],ix+11);top=100+j*220
 text(16,top,p['name'],21);text(16,top+36,f'層 {iy} / 原画 y={sculpt.Y[iy,0,ix]:.2f} / 溝設計 深さ{p["depth"]}・半幅{p["width"]}',17)
 for v,colour in zip(depths,['#a5aeb9','#73b8ff','#56e0ad']):
  pts=[(660+(k-start)*30,top+190-v[iy,k]*2.5) for k in range(start,end)]
  draw.line(pts,fill=colour,width=3)
 draw.line([(660,top+190),(1260,top+190)],fill='#81929b')
 for z in [0,20,40,60]:
  yy=top+190-z*2.5;draw.line([(650,yy),(658,yy)],fill='#81929b');text(622,yy-10,str(z),12)
 for k in [start,ix,end-1]:text(653+(k-start)*30,top+195,f'{sculpt.X[iy,0,k]:.0f}',12)
 text(1290,top+191,'x →',14)
 removed=((pre[iy,:,start:end]>0)&(b[iy,:,start:end]==0)&(sculpt.Z[iy,:,start:end]>0)).sum()
 text(16,top+72,f'この範囲の実除去 {int(removed)} セル（近側）',18)
 samples.append({'groove':p['name'],'layer':int(iy),'PNG_y':float(sculpt.Y[iy,0,ix]),'xIndices':list(range(start,end)),
  'PNG_x':sculpt.X[iy,0,start:end].tolist(),'R2OuterNativeZ':depths[0][iy,start:end].tolist(),
  'R3BeforeGrooveOuterNativeZ':depths[1][iy,start:end].tolist(),'R3OuterNativeZ':depths[2][iy,start:end].tolist(),
  'removedNearCellsInSection':int(removed)})
im.save(OUT/'groove-sections.png',optimize=True)
(OUT/'groove-sections.json').write_text(json.dumps({'nativeDepthCellSize':3,'worldDepthCellSize':3.96,'samples':samples},indent=2)+'\n')
print(f'Exact ledger: {len(ledger)} changed cells, 128 layer records, {len(samples)} real-depth groove profiles')
