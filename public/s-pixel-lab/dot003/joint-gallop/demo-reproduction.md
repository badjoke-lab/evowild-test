# 第003バッチ・S型1体前進デモ

Checkout the experiment commit. From the repository root, start Vite on port 4203 (reuse installed dependencies, or install the dependencies declared in package.json). Open `http://127.0.0.1:4203/evowild-test/s-pixel-lab/dot003/joint-gallop/` in a WebGL2 browser. A plain HTTP server serving repository `public/` also works at `/s-pixel-lab/dot003/joint-gallop/`. Do not open via `file://` because the local worker and JSON fetch need HTTP origin semantics.

Use the Side / Front / 45° buttons, Slow, Pause and Restart. The S-type uses the existing WebGL indexed 128-layer stack. One S advances along the pre-existing world-space route with the original 558-unit design stride and 0.72 s period. The fixed camera is anchored one stride ahead; the runner crosses it while ground markings stay in world space. This experimental excursion loops after two design strides. Distance is in S rig units, not meters. The live time readout and target period are design parameters, not a SwiftShader frame-rate measurement or a claim of biological speed. A small camera tilt in forward mode preserves visible ground near the horizon. All three in-place generation comparisons use the same exact angles and design-key cadence.

From the repository root:

```sh
export CHROMIUM_PATH=/path/to/chromium
bash scripts/s-pixel/dot003/joint-gallop/demo-local.sh
```

The capture script uses a separate capture mode, checks every one of 216 generation/view/pose draws and logs 48 world-forward frames; it also tests ordinary-page controls. The generated JSON separates per-draw pose, face count and GL status from the actual translated world x/z path. The exported design-rate cadence is 100/3 fps (24 keys per 0.72 seconds) and the slowed presentation is 16 fps. Neither is a GPU benchmark.
