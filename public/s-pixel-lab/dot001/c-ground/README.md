# 001 C — Ridge Oval road-facing diagnostic

Private-to-experiment renderer override only. Production terrain, race logic, and actors are unchanged. Baseline: `134a7307dcd13c1f159c050a718193b6da6cbcfa`.

The road's 360 triangles face down geometrically, but its normal attributes are up and its material draws front faces. The green plane (Y = −0.030) is therefore visible from above instead of the road (Y = +0.030). The S pixel renderer uses nominal sole plane Y = +0.034. This explains why projecting to the green exaggerates the visible offset; it does not indicate a physics error.

The diagnostic compares baseline / force BackSide / reverse triangle winding while keeping upward normal attributes and FrontSide. BackSide reveals the black road (negative control). Reversing winding returns the visible tan surface without moving a model, road, or camera. The comparisons are in [S Follow](one-s-follow.jpg) and [mixed Follow](mixed-follow.jpg). [Machine observations](summary.json) give the nominal plane differences at runner X/Z points, not per-foot segmentation or a general fix for every creature.

Reproduce from repository root: install existing NPM dependencies, start Vite at 4193, and use the exact observed Chromium 158.0.8127.0 binary with SwiftShader. Run:
```sh
export CHROMIUM_PATH=/path/to/chromium-158
export TRIAL_URL=http://127.0.0.1:4193/evowild-test/
node scripts/s-pixel/dot001/c-ground/replay.mjs
node scripts/s-pixel/dot001/c-ground/replay.mjs --reverse-winding
node scripts/s-pixel/dot001/c-ground/summarize.mjs
```

Fixed seed 20261214, 1100×745 CSS viewport, DPR 1, existing 30 Hz deterministic game clock (not a performance figure). Tests are S-only using IK2 hindleg, and the existing 18-runner mixed classic control to check other morphs independently of B's changes. Frames 60/140 = Race, 222/249 = Follow. No change to source terrain or shared adapter is part of this branch. No release decision.

All eight sampled full game states and positions matched across the three versions. No page, request, or WebGL errors occurred at the recorded checks. At S-only Follow F222 the nominal sole projects 4.17 px from green and 0.26 px from the road. In the 18 mixed control at F222 the ranges across S/P/E/A were 3.44–5.16 px versus 0.22–0.32 px. This does not prove subpixel physical contact for each individual leg.
