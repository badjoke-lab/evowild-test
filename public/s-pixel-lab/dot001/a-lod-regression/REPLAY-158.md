# Agent A: Chromium 158 independent replay

**PASS for the one-S LOD regression only.** This supersedes the fresh-replay HOLD in [the earlier audit](README.md). It does not approve 18-racer adoption, desktop/mobile hardware performance, or main integration.

- Replayed baseline `134a7307dcd13c1f159c050a718193b6da6cbcfa` in Dot Cloud with Node 24, HeadlessChrome 158.0.8127.0 / ANGLE SwiftShader and WebGL2. Old and corrected axes used the same seed, initial state, camera, 30 Hz deterministic clock and playback path.
- Main Race/Follow: **180/180** matching old/new state, draw-parameter and pose hashes. Approach: **90/90**. All 540 actual captures had valid, nonempty actor masks and zero WebGL error/context loss; both variants recorded zero page/console/HTTP/request errors and 10 verified asset receipts each.
- F067 and F095–F098: **zero pixels of the old detached region remained separately visible**. F095/F096 restored 165/179 pixels to the main component. Mid/race frames with a second component of at least 30 px: **68/102 → 0/102**.
- Inspected fresh enlarged pairs for all five priority frames, the Race→Follow handoff and adjacent mid→race and race→fine boundaries. No new major silhouette failure visible in those checks; small crown/torso differences are not treated as absent. The fine-range 78/78 PNGs were identical between variants; existing separation at F121/F122/F165 remains 45/46/45 pixels. No claim of correcting contact or existing small separations.
- The old Chromium 156 PNGs are not a gate. Historical numeric reference comparisons allow a relative/absolute tolerance of 1e-12 (first strict attempt revealed a one-ULP draw-direction difference). Hash equality between both Chromium 158 runs is exact, enforced separately.
- [Comparison video](race-follow-158.mp4), left old/right corrected, 180 frames, 6 seconds fixed render sequence, not measured FPS.
- [Enlarged reviews](review-158.jpg) · [capture log](replay-158.json) · [segmentation results](segmentation-158.json). The capture log's original `baseCommit` label is the historical reference used by the inherited runner; actual browser-served git baseline was `134a7307`. No shared game or asset code was changed.

## Reproduction

Use the checked-in runner on this branch with the repository's Node dependencies installed and a Chromium 158 executable configured for SwiftShader. Serve the repo with its Vite server on port 4180. In a second terminal:

```sh
export CHROMIUM_PATH=/path/to/chromium-158 HIND_CACHE=/path/to/empty-replay-cache
node scripts/s-pixel/dot001/a-lod-regression/replay-158.mjs
python scripts/s-pixel/dot001/a-lod-regression/review-158.py "$PWD" "$HIND_CACHE"
```

The review step uses NumPy, Pillow and SciPy. The 8-connected segmentation is a screen-mask measure, not automatic identification of anatomy. Added spending: 0.
