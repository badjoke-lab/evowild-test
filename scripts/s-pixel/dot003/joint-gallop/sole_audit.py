"""Check full transformed sole-template cell corners before renderer clipping."""
import json, math
import numpy as np
from retarget import O,V,frozen,original,BONES,CONTACT
from pathlib import Path
source=json.loads((V/'index.json').read_text())['poses'][1:]
rays={}
for k in CONTACT:
    vox,(R0,d0)=frozen.prior.TEMPLATES[k]
    iy,_,ix=np.nonzero(vox)
    src=np.column_stack([(ix+.5)*3-35,502-(iy+.5)*3.625])
    rays[k]=(R0,d0,src)
out=[]
for i,r in enumerate(source):
 for k,s in r['feet'].items():
    t=i*15/24; lo,hi=CONTACT[k]
    q=0 if s['contact'] else ((t-lo)%15-(hi-lo))/(15-(hi-lo))
    pitch=0 if s['contact'] else .27*math.sin(math.tau*q)*math.sin(math.pi*q)
    R0,d0,src=rays[k]
    R1,d1=original.rigid(BONES[k[-1]][4],np.array(s['toe']),pitch)
    new=(src-d0) @ R0 @ R1.T +d1
    leverage=(R1@R0.T)[1]
    bottom=new[:,1].max()+np.abs(leverage) @ np.array([1.5,1.8125])
    out.append({'pose':i,'limb':k,'contact':s['contact'],'minUnclippedSoleClearanceRigUnits':float(502-bottom)})
issues=[x for x in out if x['minUnclippedSoleClearanceRigUnits']<-.01]
values=[x['minUnclippedSoleClearanceRigUnits'] for x in out if not x['contact']]
audit={'method':'Rigidly transform all occupied rest-sole cell corners before voxel clipping; source raster y positive down, floor y=502; recovered design pitch and root/toe from final pose metadata. 2D rig, not terrain contact/force.',
       'totalChecks':len(out),'minNonContactClearanceRigUnits':min(values),'floorIntrusionCount':len(issues),
       'toleranceRigUnits':.01,'samples':out}
(O/'sole-clearance-audit.json').write_text(json.dumps(audit,indent=2)+'\n')
assert not issues,issues
print(len(out), min(values))
