#!/usr/bin/env bash
# Render one video and put the finished MP4 in your Windows Videos folder.
#
# Run in the Ubuntu window with (change Reels-4 to the video you want):
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/render.sh" Reels-4

ID="$1"
if [ -z "$ID" ]; then
  echo "Tell me which video, for example:"
  echo "  bash \"/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/render.sh\" Reels-4"
  exit 1
fi
P="$HOME/septianus-angga"
OUT_DIR="/mnt/c/Users/Thinkpad 13/Videos"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
mkdir -p out

echo "========== Rendering $ID (about 10-15 minutes, please wait) =========="
npx remotion render "$ID" "out/$ID.mp4" --concurrency=2 --timeout=180000 || { echo "Render failed. Copy the last lines and send them to Claude."; exit 1; }

echo "========== Copying to your Videos folder =========="
cp -v "out/$ID.mp4" "$OUT_DIR/$ID.mp4" || { echo "Copy failed"; exit 1; }

echo
echo "FINISHED. Open File Explorer > Videos > $ID.mp4"
