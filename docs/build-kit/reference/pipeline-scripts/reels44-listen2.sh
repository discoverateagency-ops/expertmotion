#!/usr/bin/env bash
# Reels-44: second quick listening, only the candidate takes, two models (about 4-8 minutes).
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-listen2.sh"
B="/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge"
P="$HOME/septianus-angga"
O="$B/reels44"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
[ -f "$O/joined44b.wav" ] || { echo "Missing $O/joined44b.wav"; exit 1; }
mkdir -p scripts
cp "$B/to-project/scripts/transcribe-joined.mjs" scripts/
for M in medium small; do
  rm -f public/reels44-listen2-$M.part.json
  WHISPER_MODEL=$M WHISPER_PROMPT="power grid bottleneck, krisis jaringan listrik, gardu, jaringan transmisi, data center, server AI, lonjakan beban daya, tiga perempat, Solusi Data Center, DM" \
    node scripts/transcribe-joined.mjs "$O/joined44b.wav" public/reels44-listen2-$M.part.json || { echo "Listening ($M) failed. Send Claude a screenshot."; exit 1; }
  mv public/reels44-listen2-$M.part.json public/reels44-listen2-$M.json
  cp public/reels44-listen2-$M.json "$O/reels44-listen2-$M.json"
done
echo
echo "DONE. Tell Claude: done"
