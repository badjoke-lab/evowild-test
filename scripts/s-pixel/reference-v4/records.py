"""Exact R3 -> R4 cell ledger and occupancy-only anatomical depth profiles."""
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
 'columns':['C-order flat index in [128,60,283]','R3 palette index','R4 palette index','last authored region'],
 'regions':{'1':'upper scapular transitions','2':'recessed inner thorax','3':'lateral and ventral tension faces',
 '4':'iliac outer fan','5':'femoral root offset face','6':'scapular fold','7':'iliac femoral lip','8':'inner thoracic fold'},
 'unchangedCellsOmitted':True},indent=2)+'\n')
layers=[{'layer':iy,'PNG_y':float(sculpt.Y[iy,0,0]),**sculpt.difference(a[iy],b[iy])} for iy in range(128)]
(OUT/'layer-changes.json').write_text(json.dumps(layers,indent=2)+'\n')

font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
profiles=[('肩前方：上端から丸い面へ','x',276,210,278),('肩中央：胸郭へ続く高低差','x',312,210,278),
 ('肩後方：胸郭への戻り','x',339,215,278),('胸内側：落ち込みと張り','y',282,312,388),
 ('胸下側：折れと戻り','y',301,318,394),('骨盤外側から大腿付け根','y',247,484,561),
 ('大腿付け根の外側面','y',266,511,578)]
im=Image.new('RGB',(1380,110+len(profiles)*230),'#17242c');draw=ImageDraw.Draw(im)
def text(x,y,t,size=20):draw.text((x,y),t,font=ImageFont.truetype(font,size),fill='white')
text(16,10,'R4 断面の実セル外端 / 色に依存しない奥行き比較',28)
text(16,54,'灰：R3　緑：R4　縦軸はnative深さ（1セル=3、worldでは3.96）　近側の占有セルを計測',18)
def outer(v):
 depth=np.max(np.where((v>0)&(sculpt.Z>0),sculpt.Z,0),axis=1)
 return np.where(depth>0,depth+1.5,0)
depths=[outer(v) for v in [a,b]];rows=[]
for j,(name,axis,fixed,start,end) in enumerate(profiles):
 top=110+j*230;text(16,top,name,22)
 if axis=='x':
  ix=int(np.argmin(abs(sculpt.X[0,0]-fixed)));ys=sculpt.Y[:,0,0];indices=np.flatnonzero((ys>=start)&(ys<=end))[::-1]
  coords=ys[indices];slices=[v[indices,ix] for v in depths];actual=float(sculpt.X[0,0,ix]);grid=[(int(iy),ix) for iy in indices]
 else:
  iy=int(np.argmin(abs(sculpt.Y[:,0,0]-fixed)));xs=sculpt.X[0,0];indices=np.flatnonzero((xs>=start)&(xs<=end))
  coords=xs[indices];slices=[v[iy,indices] for v in depths];actual=float(sculpt.Y[iy,0,0]);grid=[(iy,int(ix)) for ix in indices]
 text(16,top+39,f'原画 {axis}={actual:.2f} / {"y" if axis=="x" else "x"} {start}〜{end}',18)
 altered=int(sum(np.count_nonzero(a[iy,:,ix]!=b[iy,:,ix]) for iy,ix in grid));text(16,top+76,f'この断面列の変更セル：{altered}（両側）',18)
 for values,color in zip(slices,['#a5aeb9','#56e0ad']):
  points=[(660+(float(c)-start)/(end-start)*590,top+180-float(z)*2.5) for c,z in zip(coords,values)]
  draw.line(points,fill=color,width=3)
 draw.line([(660,top+180),(1250,top+180)],fill='#81929b')
 for z in [0,20,40,60]:
  yy=top+180-z*2.5;draw.line([(650,yy),(658,yy)],fill='#81929b');text(622,yy-10,str(z),12)
 for c in [start,(start+end)/2,end]:text(653+(c-start)/(end-start)*590,top+188,f'{c:.0f}',13)
 rows.append({'part':name,'fixedAxis':axis,'fixedPNG':actual,'varyingPNG':coords.tolist(),
  'yxColumnIndices':grid,'R3OuterNativeZ':slices[0].tolist(),'R4OuterNativeZ':slices[1].tolist(),'changedCellsBothSides':altered})
im.save(OUT/'surface-sections.png',optimize=True)
(OUT/'surface-sections.json').write_text(json.dumps({'depthCellSize':3,'depthWorldCellSize':3.96,'samples':rows},indent=2)+'\n')
print(f'Exact R4 ledger: {len(ledger)} changed cells, 128 layer records, {len(rows)} occupancy depth profiles')
