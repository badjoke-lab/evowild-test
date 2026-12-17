# Plate 626 joint-angle retarget / 128-layer S

This experiment is independent, not a merge or adoption. The source is [NGA, Eadweard Muybridge, Plate 626](https://www.nga.gov/artworks/167044-plate-number-626-annie-g-galloping), distributed as public-domain media under [NGA Open Access](https://www.nga.gov/artworks/free-images-and-open-access). The original catalogue describes one stride, 16 lateral stills and a nominal 31-ms time interval. The fit uses photo 1–15 as cyclic samples; photo 16 is a nominal repeated cycle boundary, not a further 16th independent phase. It does not retime observations to Plate 628, a separate incompletely timed comparison. Exact timestamps and anatomical lead from the overlapping side remain uncertain. No motion data from PFERD.

The reference chain is shoulder–elbow–carpus–distal tip or hip–stifle–hock–distal tip. The visible distal mark may be toe/hoof rather than a reliably visible ankle. Missing projected coordinates are periodically interpolated; they are not recategorized as observations. Each limb keeps its original S link lengths and depth. The solver fits three projected segment directions, two signed hinge changes, and root-relative landmark coordinates; it does not target hoof endpoints alone. Stance is a hard lock in world X and vertical toe position under the existing S stride convention. Swing floor limits, an articulation bound, and periodic velocity/acceleration penalties constrain the cyclic fit. Successive segment direction and hinge-angle changes, including the last-to-first seam, are capped at 35° in the selected fit. Joint trajectories, the four sole transforms, and inclined/bobbing trunk and neck drive the frozen native indexed section pipeline using original R4 source material. Idle bytes are unchanged; no stock files are edited.

`keyframes.json` records the exact-source-phase numerical gate prior to constructing the complete 24-key fit. `validation.json` retests the complete build's actual display keys against all three runs, so the pre-bake constraint fit is not misrepresented as the baked result. Angular error and positional error are projection-space diagnostics, not race quality certification. `cyclic-fit.json` exposes all input poses to the bake. Neither airborne model duration, camera projection nor visually tracked near/far labels prove the exact 3D horse motion.

Reproduce in this repo using NumPy, SciPy, Pillow and Node dependencies:
```sh
export OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
D=scripts/s-pixel/dot003/joint-gallop
# Provide batch002's poses/index.json from its experiment branch:
python "$D/retarget.py" --keyframes /path/to/batch002/poses/index.json
python "$D/retarget.py"
python "$D/pack.py"
python "$D/validate.py" /path/to/batch002/poses/index.json
```

The swing guard checks the original sole template’s transformed *cell corners* before voxel grid clipping. If any exceed the ground, it lifts the complete swing chain and rigid sole as a unit by just enough to reach a 0.12 rig-unit safety gap, capped at 3.01. No lengths, angles, stance fixtures or selected source-priority frames are changed by that correction. Guard amplitudes and minimum template-corner clearances are recorded in the baked validation.
