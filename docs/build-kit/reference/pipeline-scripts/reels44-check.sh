#!/usr/bin/env bash
# Reels-44: one last quick listening, to the EDITED voice (all chosen takes joined), medium model, about 2-3 minutes.
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-check.sh"
B="/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge"
P="$HOME/septianus-angga"
O="$B/reels44"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
[ -f "$O/check44.wav" ] || { echo "Missing $O/check44.wav"; exit 1; }
mkdir -p scripts
cp "$B/to-project/scripts/transcribe-joined.mjs" scripts/
rm -f public/reels44-check.part.json
WHISPER_MODEL=medium WHISPER_PROMPT="power grid bottleneck, krisis jaringan listrik, gardu, jaringan transmisi, data center, server AI, lonjakan beban daya, tiga perempat, Solusi Data Center, DM" \
  node scripts/transcribe-joined.mjs "$O/check44.wav" public/reels44-check.part.json || { echo "Listening failed. Send Claude a screenshot."; exit 1; }
mv public/reels44-check.part.json public/reels44-check.json
cp public/reels44-check.json "$O/reels44-check.json"
echo
echo "DONE. Tell Claude: done"
