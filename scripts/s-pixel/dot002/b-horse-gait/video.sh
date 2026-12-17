#!/bin/bash
set -euo pipefail
F="${1:-horse-frames}"
O=public/s-pixel-lab/dot002/b-horse-gait
for view in side front quarter; do
  ffmpeg -v error -y -stream_loop 2 -framerate 16 -i "$F/$view-0-%02d.png" -stream_loop 2 -framerate 16 -i "$F/$view-1-%02d.png" \
    -filter_complex "[0:v][1:v]hstack,pad=896:364:0:44:color=0x15222e,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='OLD IK2':x=15:y=13:fontsize=18:fontcolor=white,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='PHOTO RETARGET / PLATE 626':x=463:y=13:fontsize=18:fontcolor=white,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='$view / slowed equally':x=650:y=345:fontsize=12:fontcolor=white,format=yuv420p[v]" \
    -map '[v]' -frames:v 72 -c:v libx264 -preset fast -crf 22 -movflags +faststart "$O/$view.mp4"
done
printf '%s\n' 'file side.mp4' 'file front.mp4' 'file quarter.mp4' > "$O/playlist.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$O/playlist.txt" -c copy -movflags +faststart "$O/compare.mp4"
rm "$O/playlist.txt"
cp "$F/capture.json" "$O/capture.json"
