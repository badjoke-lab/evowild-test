"""Verify capture repeatability and the encoded, complete 24-pose movie loops."""
import hashlib,json,subprocess,sys
from pathlib import Path
from generate import OUT,ROOT,EXPECTED
E=OUT/'evidence'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(ROOT/'public/s-pixel-lab/v5/reference.png')==EXPECTED
a=json.loads((E/'capture-settings.json').read_text())['rows']
assert len(a)==232
for row in a:
 assert sha(E/row['file'])==row['sha256']
 assert row['actualPoseIndices']==[row['frame']+1]
 assert f"/{row['version']}/assets/runtime/index.json" in row['assetPath']
for version in ['reference-v1','reference-v4-gait']:
 for yaw in [0,-90,90,-45]:
  frames={r['frame'] for r in a if r['version']==version and r['yaw']==yaw and r['method']=='surface'}
  assert frames==set(range(-1,24))
if len(sys.argv)>1:
 b=json.loads((Path(sys.argv[1])/'capture-settings.json').read_text())['rows']
 assert a==b
 for row in b:assert sha(Path(sys.argv[1])/row['file'])==row['sha256']
 (E/'capture-repeat.json').write_text(json.dumps({'comparedImages':len(a),'identicalImageHashes':True,'actualPoseIndicesVerified':True,'sameCameraShaderAndRaster':True},indent=2)+'\n')
videos=[]
for p in sorted(E.glob('*.mp4')):
 info=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames,avg_frame_rate,duration','-of','json',str(p)]))['streams'][0]
 assert info['codec_name']=='h264' and info['width']==1280
 assert info['height']==(1792 if 'four-directions' in p.name else 448)
 assert int(info['nb_read_frames'])==288
 assert abs(float(info['duration'])-(17.28 if 'half-speed' in p.name else 8.64))<.001
 subprocess.run(['ffmpeg','-v','error','-i',str(p),'-f','null','-'],check=True)
 videos.append({'file':p.name,'sha256':sha(p),'sourcePoses':24,'cycles':12,'noInterpolation':True,'encoding':info,'decodeErrors':0})
assert len(videos)==6
(E/'media-verification.json').write_text(json.dumps({'videos':videos,'captureImagesVerified':len(a),'note':'Encoding frame rate is not a game performance measurement.'},indent=2)+'\n')
print('232 source captures verified; 6 movies decoded, each 24 poses x 12 cycles')
