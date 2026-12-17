# Four-up comparison

Columns: **actual Plate 626 photo / Old IK2 / Batch 002 / Batch 003**. All S columns use the same side camera, capture cadence and 24 sampled phases. Source photographs are mirrored to match the S direction. The horse and S have different anatomy; the image sizes are merely fit to their panels and are not a spatial calibration.

Author: Eadweard Muybridge. Source: [National Gallery of Art, Plate 626](https://www.nga.gov/artworks/167044-plate-number-626-annie-g-galloping), Corcoran Collection (Museum Purchase, 1887); NGA marks the object media public domain and distributes eligible imagery under [Open Access/CC0](https://www.nga.gov/artworks/free-images-and-open-access). Original [nominal inter-exposure interval: 31 ms](https://archives.upenn.edu/wp-content/uploads/2018/01/muybridge-animal-locomotion-catalogue.pdf#page=47). Photographs are nearest ordinal phase samples, not interpolated video or real-time horse footage. The sixteenth exposure is a closure observation and is not duplicated into the loop. A 0.465 s first-to-last scan interval is not the design runtime of S.

[Normal](four-normal.mp4): 0.72 seconds per S cycle. [Slow](four-slow.mp4): 1.5 seconds per S cycle. The three repeated cycles in each video use identical source and animation frame correspondence. Representative poses: [626 #3](keyframe-626-03.jpg), [#8](keyframe-626-08.jpg), [#10](keyframe-626-10.jpg), [#11](keyframe-626-11.jpg).

Run after collecting the matched side PNGs:

```sh
python scripts/s-pixel/dot003/joint-gallop/montage.py \
  --nga /path/to/nga-626-full.jpg --frames demo-frames
```

Requires Pillow, FFmpeg/libx264 and DejaVu Sans. See [montage-timing.json](montage-timing.json) for the machine-readable map.
