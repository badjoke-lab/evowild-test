# Agent D — Chromium 158 one-S performance audit
**Measured on the exact `134a7307dcd13c1f159c050a718193b6da6cbcfa` game checkout.** This is not a 18/50/100-runner result or an adoption decision. No application files changed.
 
| LOD | mean triangles old → new (24 running poses) | median sync draw ms old → new | p95 ms old → new |
|---|---:|---:|---:|
| mid | 813.5 → 942.8 | 4.5 → 5.0 | 12.4 → 14.0 |
| race | 1172.6 → 1303.6 | 4.0 → 5.4 | 20.3 → 15.7 |
| fine | 3191.4 → 3191.4 | 8.3 → 7.6 | 29.0 → 21.8 |

Headless Chromium 158.0.8127.0, ANGLE Vulkan SwiftShader with WebGL2. One rendered S on live Ridge Oval course, 15 fixed replay frame positions (5 per LOD), alternating order, 2 warmup + 10 measured pairs per position; 50 observations per variant per LOD. Course and depth restored, pixel draw plus synchronous 1x1 readback measured with native clock. Not overall frame time or graphics hardware timing. Shared cloud workload and unchanged fine control show meaningful variance; do not infer a race p95 improvement from this one run. No GL errors in timed passes or page/HTTP/failed request failures in recorded sessions.

Geometry gzip 886,578 → 921,709 bytes (+35,131); each index 4,685 bytes. Directly counted from manifest/index, skipping the static pose for triangle means. Variant geometry is the only measured asset size delta; common paint retained.

Five alternating fresh browser-context/reload samples per variant, localhost Vite. Ready (navigation through S asset loaded including polling), median/p95 ms old → new: fresh 2594/2815 → 2228/2817; reload 1887/5033 → 1403/2050. JS heap used at ready, MB median/p95 old → new: fresh 16.40/16.54 → 23.22/23.32; reload 36.92/43.37 → 36.45/41.96. p95 with five trials is the maximum, not a stable tail estimate. Fresh context is not a cold OS/server process. JS heap is not peak memory, GPU memory, or native memory. Resource Timing for S-pixel resources included (22 entries per load); dedicated far-atlas tile cost was not isolated.

## Reproduce
On the pinned checkout install its Node dependencies, start Vite at 127.0.0.1:4180, and run with an executable Chromium 158:
```sh
CHROMIUM_PATH=/path/to/chromium node scripts/s-pixel/dot001/d-perf-assets/bench158.mjs
```
The harness reuses the existing capture/bootstrap and timing hook but does not gate on legacy Chromium PNG hashes. It writes plain JSON. [Compressed original measurement JSON](chromium158.json.gz) can be expanded with `gzip -dc chromium158.json.gz`. Additional spend: 0.
