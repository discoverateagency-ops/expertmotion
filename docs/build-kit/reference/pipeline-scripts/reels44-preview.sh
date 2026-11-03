#!/usr/bin/env bash
# Reels-44: makes a quick PREVIEW video (half size, 540 x 960) and puts it in your Windows
# Videos folder as "Reels-44-preview.mp4". Same edit as the final, just smaller so it is faster.
#
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-preview.sh"

P="$HOME/septianus-angga"
OUT_DIR="/mnt/c/Users/Thinkpad 13/Videos"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
mkdir -p out

echo "========== Rendering the Reels-44 preview (about 5-8 minutes, please wait) =========="
npx remotion render Reels-44 out/Reels-44-preview.mp4 --scale=0.5 --concurrency=2 --timeout=242000 \
  || { echo "Render failed. Copy the last lines and send them to Claude."; exit 1; }

STAMP="$(date +%H%M)"
cp -v out/Reels-44-preview.mp4 "$OUT_DIR/Reels-44-preview.mp4" || { echo "Copy failed"; exit 1; }
cp -v out/Reels-44-preview.mp4 "$OUT_DIR/Reels-44-preview-$STAMP.mp4"
echo
echo "FINISHED. Open File Explorer > Videos > Reels-44-preview-$STAMP.mp4  (same video, a new name so the player does not show an old copy)"
