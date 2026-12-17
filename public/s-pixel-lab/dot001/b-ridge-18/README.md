# Agent B: Ridge Oval mixed-field experiment

**Experimental branch only. No product adoption decision.** Pinned parent: `134a7307dcd13c1f159c050a718193b6da6cbcfa`. The original game (single S) first rendered via WebGL2 in Chrome Headless 158.0.8127.0 / ANGLE Vulkan SwiftShader. The new adapter gate requires the explicit `dot001Ridge18=1` plus the original opt-in trial, IK2, mixed field and exactly 18 racers. The one-S gate and ordinary race paths remain unchanged. The only experimental renderer difference between the two arms is the old vs protected IK2 mid/race LOD assets.

- [180-frame synchronized comparison](synchronized.mp4): old left, corrected right; Race F000–089, Follow F090–179; encoded at the nominal 30 Hz **simulation** cadence, not measured FPS.
- [Follow F095 crop](f095-crop.png): same crop and nearest-neighbor scaling on both halves; old left. F095 is the mixed run frame index, not an equivalence claim about the earlier single-S pose.
- [Summary and LOD transitions](summary.json), [full frame state/draw/timing trace](run.json.gz), [separate no-PNG timing pass](timing.json).
- **S5 / P4 / E4 / A5** (S IDs 1, 5, 9, 13, 17), unchanged stock mixed-field preset. Both arms: 180/180 matching hashes of all racer state and camera; all five S records submitted and thirteen non-S meshes visible in the game flags, including overlapping racers. GL and recorded page/network load errors 0.
- Race used mid/race; Follow used mid/race/fine, with the same LOD changes in both arms. Selected frames show visible limbs, crown and tail in the field; overlapping racers obscure some regions, so not every limb can be independently traced on all frames. Objects crossed the image edge in Follow but the recorded bounding-sphere culling counter remained zero for S; natural S out/in is **not** shown. This capture is not a replacement for Agent A's isolated one-S anatomy audit.
- Timing records full real wall-clock frame execution plus one-pixel synchronous GL readback, excluding PNG encoding. Shared-cloud software renderer; other isolated work can introduce noise. Not physical GPU timing, a 30 fps claim, or an estimate for 50/100 racers.

## Supplemental forced camera diagnostic

In a separate session, [the frozen-frame forced culling check](forced-culling.json) rotated the actual game camera 180° and restored it without advancing game time. S submissions were 5 → 0 → 5, with frustum-out counts 0 → 5 → 0, no GL/load errors, unchanged 18-runner state, and identical restored camera and per-S draw data. This verifies culling/re-entry in the forced camera case only, not spontaneous out/in in the primary 180 frames or occluded limb quality. With the Vite server running as below, use `node scripts/s-pixel/dot001/b-ridge-18/culling.mjs` and the same Chromium settings. The test injects a temporary Playwright response hook; no shared gameplay code or primary artifacts are changed.

## Reproduce

Run from a checkout of this experiment on Node 24. Install existing dependencies with `npm install --ignore-scripts --no-package-lock`, start `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4180 --strictPort`, then:

```sh
CHROMIUM_PATH=/path/to/chromium-158 \
EVO_B_OUT=/tmp/evowild-b \
node scripts/s-pixel/dot001/b-ridge-18/record.mjs
```

The capture seeds both arms identically (20261214), advances 90 warmup ticks, then captures 180 counted frames. Use `--timing-only` to measure without screenshot encoding. The runner asserts state equality within one browser environment, not byte identity with the historical Chromium 156 screenshots. Assets remain the existing 128-layer pixel pipeline. No main merge, 3D migration, 50/100-racer run or additional spending.
