#!/usr/bin/env bash
# Reels-44 FINAL: installs the edit (if not done yet), checks the files match, then renders the full-size video.
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-final.sh"
B="/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge"
P="$HOME/septianus-angga"
bash "$B/reels44-install.sh" || { echo "Install stopped. Copy the last lines and send them to Claude."; exit 1; }
cd "$P" || exit 1
echo; echo "========== Checking the files match =========="
bad=0
chk() { cmp -s "$1" "$2" && echo "OK  $2" || { echo "DIFFERENT: $2"; bad=1; }; }
chk "$B/to-project/src/Reels44.tsx" src/Reels44.tsx
chk "$B/to-project/src/reels44/cues.ts" src/reels44/cues.ts
chk "$B/to-project/src/reels44/edit.ts" src/reels44/edit.ts
chk "$B/to-project/src/reels44/graphics.tsx" src/reels44/graphics.tsx
chk "$B/reels44/reels44-words.json" public/reels44-words.json
[ "$bad" = 0 ] || { echo "Files do not match. Tell Claude: cmp failed"; exit 1; }
echo; echo "========== Rendering Reels-44 (full size) =========="
bash "$B/render.sh" Reels-44
