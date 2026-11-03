#!/usr/bin/env bash
# Reels-44 prep (nothing in your raw files changes)
#  1. checks your two raw files
#  2. listens ONCE to all your phrases joined into one file (about 3-6 minutes)
#     -> Claude uses it to confirm your last clean takes and get your exact words
#  3. makes ONE clean master video for Remotion: public/Reels 44.mp4
#       - camera turned upright (1080 x 1920), 30 fps
#       - your separate audio on it, in sync (Claude measured: the camera started
#         3.938 s BEFORE the audio recorder, so the first 3.938 s of the video are skipped)
#       - voice cleaned the Reels 13-40 way and evened out to a standard loudness
#  4. makes a light 720p preview copy for Studio
#
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-prep.sh"

B="/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge"
P="$HOME/septianus-angga"
VID="/mnt/d/Septianus Angga/Raw Video/Reels 44.MP4"
AUD="/mnt/d/Septianus Angga/Raw Audio/Reels 44.m4a"
OFFSET="3.938"
MASTER="public/Reels 44.mp4"
O="$B/reels44"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
step() { echo; echo "========== $1 =========="; }

step "1/4 Check your raw files"
[ -f "$VID" ] || { echo "Video not found: $VID"; exit 1; }
[ -f "$AUD" ] || { echo "Audio not found: $AUD"; exit 1; }
[ -f "$O/joined44.wav" ] || { echo "Missing $O/joined44.wav"; exit 1; }
[ -f "$B/to-project/scripts/transcribe-joined.mjs" ] || { echo "Missing $B/to-project/scripts/transcribe-joined.mjs"; exit 1; }
echo "OK video: $VID"
echo "OK audio: $AUD"

step "2/4 Listening once to all your phrases (medium model, about 3-6 minutes, please wait)"
mkdir -p scripts
cp "$B/to-project/scripts/transcribe-joined.mjs" scripts/
if [ ! -f public/reels44-listen.json ]; then
  rm -f public/reels44-listen.part.json
  # only a list of names (never the script itself), so the model listens instead of echoing
  WHISPER_MODEL=medium WHISPER_PROMPT="power grid bottleneck, krisis jaringan listrik, gardu, jaringan transmisi, data center, server AI, lonjakan beban daya, Solusi Data Center, DM" \
    node scripts/transcribe-joined.mjs "$O/joined44.wav" public/reels44-listen.part.json || { echo "Listening failed. Send Claude a screenshot."; exit 1; }
  mv public/reels44-listen.part.json public/reels44-listen.json
else
  echo "OK already done"
fi
cp public/reels44-listen.json "$O/reels44-listen.json"
echo done > "$O/step-listen-done.txt"

step "3/4 Make the synced, upright master video (about 2-4 minutes, please wait)"
if [ ! -f "$MASTER" ]; then
  ffmpeg -y -loglevel error -stats \
    -ss "$OFFSET" -i "$VID" -i "$AUD" \
    -map 0:v:0 -map 1:a:0 \
    -vf "transpose=1,fps=30,format=yuv420p" \
    -c:v libx264 -preset veryfast -crf 20 \
    -af "highpass=f=90,equalizer=f=280:width_type=o:width=1.2:g=-3,afftdn=nr=12:nf=-50:tn=1,agate=threshold=0.02:ratio=3:range=0.25:attack=5:release=90:knee=4,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 202k \
    -shortest -movflags +faststart "$MASTER" || { echo "Making the master failed"; exit 1; }
  mkdir -p public/reels44 && echo "clean chain applied in prep" > public/reels44/voice-clean-v1.txt
  echo "OK"
else
  echo "OK already made"
fi
ffprobe -v error -show_entries stream=width,height,r_frame_rate -show_entries format=duration -of compact "$MASTER"

step "4/4 Make the 720p preview copy (so Studio is smooth)"
mkdir -p public/proxy
if [ ! -f "public/proxy/Reels 44.mp4" ]; then
  ffmpeg -y -loglevel error -stats -i "$MASTER" -vf "scale=720:-2" \
    -c:v libx264 -preset veryfast -crf 26 -c:a aac -b:a 128k "public/proxy/Reels 44.mp4" && echo "OK"
else
  echo "OK already made"
fi
echo done > "$O/step-prep-done.txt"

echo
echo "DONE. Tell Claude: done"
