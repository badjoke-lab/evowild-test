# Experimental S × 1: gallop from Plate 626

Compare only; do not integrate. Base `134a7307dcd13c1f159c050a718193b6da6cbcfa`. The old S and the retarget are the same 128-layer voxel rendering path and 24-key cadence. Old left/new right. **Recorded paired footage:** [all angles](compare.mp4), [side](side.mp4), [front](front.mp4), [45° oblique](quarter.mp4). Video is equally slowed to 16 frames/s: a 1.5 s presentation cycle, not measured horse timing. The browser preview uses the matched existing 0.72 s S cadence. No Ridge race, untested mobile speed.

Input: Eadweard Muybridge, [NGA Plate 626, Annie G.](https://www.nga.gov/artworks/167044-plate-number-626-annie-g-galloping), museum marks image public domain under its [open-access policy](https://www.nga.gov/artworks/free-images-and-open-access). The [original catalogue](https://archives.upenn.edu/wp-content/uploads/2018/01/muybridge-animal-locomotion-catalogue.pdf#page=47) lists 16 lateral photos, one stride and a nominal 31 ms interval (first-to-last ≈0.465 s); exact exposure times are unavailable. [Plate 628, Daisy](https://www.nga.gov/artworks/167046-plate-number-628-daisy-galloping) is a 3/4-stride comparison, not a cyclic/timed input. No PFERD.

- [Source observations](source626.json) carry image-pixel coordinates, visibility and contact uncertainty. Tracks called near/far are visual correspondence hypotheses only, not confirmed anatomical side or lead. Photos 1–15 feed the cyclic resampler; #16 is treated as the uncertain nominal closure observation, not duplicated into the loop.
- Normalized hoof X/Y shape informs S swing travel and lift, signed to match the S rig. Stance starts/ends between source samples, centers the observed toe track, and locks toe position in calculated world X using S's existing stride convention. This replicates support ordering and the gathered aerial phase, not a horse's absolute anatomy/speed. Extension, foot pitch and relative depth are bounded S-model inferences. Hip/shoulder pitch and height drive limited torso movement; head-to-neck height variation drives a bounded neck hinge. Hock/knee trajectories are fixed-length inverse kinematics, not measured depth.
- Rigid bone logic reuses IK transforms and the source rest face/sole plus R1–R4 indexed contour sections, not a competing 3D model. Stored idle source stays byte-identical. No stored baseline asset is rewritten.
- [Numeric artifact](verification.json), [browser capture receipts](capture.json), [native indexed pose recipes](poses/index.json). Exact absence of computed stance drift does not prove no visual flicker or anatomical realism. Compare with photographs and review all three views before adoption.

Reproduce from repo root with existing Python NumPy/SciPy/Pillow and Node dependencies:
```sh
export OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
D=scripts/s-pixel/dot002/b-horse-gait
python "$D/retarget.py"
python "$D/pack.py"
python "$D/verify.py"
# Start Vite at 4198 and set CHROMIUM_PATH to the 158 executable.
node "$D/capture.mjs"
bash "$D/video.sh"
```

## Outcome: HOLD for motion quality

The comparison captures all three views × 24 poses × 2 versions (144 actual WebGL frames, no browser/GL errors). The 13.5 s combined MP4 decodes to 216 H.264 frames. Rear-to-front support timing and the tucked rear leg are more distinct than the existing IK2 in selected side/oblique frames. However the candidate suspension covers sample indices 22–23 and 0–7 (10/24); only the three source photos #2–4 show clear aerial phase. That model extension is not a validated air-time duration and can read as a float. The silhouette does not convincingly reproduce the full gathered-to-extended sweep of the photographed horse. A 24-cell tail-side cluster in pose 07 is detached by face adjacency but is connected by edge/corner adjacency; this is not proof of a visible gap. No final “horse-like” PASS. [All 24 side poses](pose-sheet.jpg).
