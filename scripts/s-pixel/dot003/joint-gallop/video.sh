#!/usr/bin/env bash
set -euo pipefail
F="$(realpath "${1:-demo-frames}")"
O=public/s-pixel-lab/dot003/joint-gallop
font=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
for speed in design slow; do
  rate=100/3
  [[ "$speed" == slow ]] && rate=16
  for view in side front quarter; do
    ffmpeg -v error -y -threads 2 -stream_loop 2 -framerate "$rate" -i "$F/$view-2-%02d.png" \
      -vf "pad=448:352:0:32:color=0x15222e,drawtext=fontfile=$font:text='BATCH 003 / $view / $speed':x=8:y=7:fontsize=15:fontcolor=white,format=yuv420p" \
      -frames:v 72 -threads 2 -c:v libx264 -preset fast -crf 22 -movflags +faststart "$O/demo-$view-$speed.mp4"
  done
  printf '%s\n' "file demo-side-$speed.mp4" "file demo-front-$speed.mp4" "file demo-quarter-$speed.mp4" > "$F/play-$speed.txt"
  (cd "$O"; cat > "demo-order-$speed.txt" < "$F/play-$speed.txt"; ffmpeg -v error -y -f concat -safe 0 -i "demo-order-$speed.txt" -c copy -movflags +faststart "demo-three-$speed.mp4"; rm "demo-order-$speed.txt")
done
for pace in design slow; do
  rate=100/3; name=demo-forward
  [[ "$pace" == slow ]] && { rate=16; name=demo-forward-slow; }
  ffmpeg -v error -y -framerate "$rate" -i "$F/advance-%02d.png" \
    -vf "pad=448:352:0:32:color=0x15222e,drawtext=fontfile=$font:text='BATCH 003 / fixed camera / $pace':x=8:y=7:fontsize=15:fontcolor=white,format=yuv420p" \
    -frames:v 48 -threads 2 -c:v libx264 -crf 21 -movflags +faststart "$O/$name.mp4"
done
