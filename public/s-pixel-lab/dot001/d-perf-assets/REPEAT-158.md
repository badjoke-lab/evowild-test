# D follow-up: serialized Chromium 158 repeat

The earlier data remains intact. On 18 December 2026 JST, B's timed pass ended at 07:33:14 and this repeat ran at 07:33:32–07:34:22, without any B browser run during that interval. Dot shared cloud, Chromium 158.0.8127.0 / WebGL2 / ANGLE SwiftShader, not physical GPU. The same `bench158.mjs` was used: 50 paired samples per LOD and variant (course redraw restoration, synchronized one-pixel readback), plus five load trials per variant and condition. No additional fees.

| One S, draw median/p95 (ms) | Old | Fixed |
|---|---:|---:|
| mid | 2.7 / 12.7 | 3.0 / 6.2 |
| race | 2.6 / 6.6 | 2.8 / 8.7 |
| fine (unchanged asset) | 4.4 / 17.8 | 5.3 / 17.4 |

Fresh-context readiness median 1,119.6→1,219.0 ms with JS heap 15.87→16.67 MB; reload median 932.4→977.3 ms with JS heap 41.35→38.08 MB. Heap values are post-readiness JS use, not process peak, GPU or native memory. Even the fine control has timing variance. This is not an 18-, 50-, or 100-runner FPS measurement or proof of a performance improvement.

[Raw repeat results](chromium158-repeat.json.gz), [original run](chromium158.json.gz), [setup](README.md).
