> **Current verdict:** [One-S regression PASS after the fresh Chromium 158 replay](REPLAY-158.md). The historical HOLD record follows unchanged.

# Agent A — Ridge Oval one-S LOD audit

**HOLD: independent audit of a prior capture passed; fresh replay and independent visual review were not performed.** Do not treat this as a new render, a new set of screenshots, or an adoption decision.

- Baseline: `134a7307dcd13c1f159c050a718193b6da6cbcfa`; existing single-S run, 180 Race/Follow frames + 90 approach frames, not a multi-racer test.
- [Independent audit JSON](audit.json), [audit script](../../../../scripts/s-pixel/dot001/a-lod-regression/audit-recording.py).
- Immutable baseline [comparison image](https://github.com/badjoke-lab/evowild-test/blob/134a7307dcd13c1f159c050a718193b6da6cbcfa/public/s-pixel-lab/r4-ik2-lod-hindleg/evidence/F095-F096.png) and [comparison video](https://github.com/badjoke-lab/evowild-test/blob/134a7307dcd13c1f159c050a718193b6da6cbcfa/public/s-pixel-lab/r4-ik2-lod-hindleg/evidence/race-follow.mp4): hashes recomputed, neither recaptured nor duplicated.
- Compared every recorded frame's engine, camera/draw, pose, time, view and LOD signatures across variants; matched 180/180 main and 90/90 approach. Both prior logs contain zero WebGL errors; this is not a new WebGL run. Recomputed the pinned original hash and checked all 12 unique asset bytes against the stored asset receipts.
- Read the stored segmentation columns independently at 30 px threshold: main mid/race 68 → 0 frames with large disconnected components (91 mid + 11 race). F067/F095/F096/F097/F098 had 0 pixels in the old disconnected region still separated by the recorded metric. F095/096 old gap 11 px (Follow, race LOD, pose 09); 165 and 179 pixels joined the new main component, with some pixels returning to background rather than joining. Positive second components elsewhere are not assumed to be rear foot.
- Main transitions F091 mid→race and F102 race→fine; approach sprite→transition F−66 and transition→mid F−58. Fine 78/78 image+mask SHA pairs unchanged; separations F121 45 px, F122 46 px, F165 45 px remain in the recorded fine evidence. Scan compares prior captures; it cannot independently adjudicate crown, shoulder, thorax, hips, limb and tail appearance, temporal flicker, or fresh GPU behavior.
- The recorded silhouette XOR versus fine falls 35,392 → 30,039 across 102 comparable frames; this is a recorded mask figure, not an artistic acceptance score.

## Reproduce
With the allowed branch script and an independently detached checkout of the baseline, run:
```sh
python scripts/s-pixel/dot001/a-lod-regression/audit-recording.py /path/to/134a7307
```
The machine output here was generated using the same audit function against pinned raw commit bytes. For a **fresh replay**, use the baseline capture procedure in an isolated environment with its matching Chromium/SwiftShader and pinned dependencies; redirect fresh outputs to an isolated checkout. This Dot Cloud's Chromium wrapper pointed to a missing binary, and the checkout/toolchain was not ready. No baseline assets, LOD writer, actors, or main changes. No spending.
