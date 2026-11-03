#!/usr/bin/env bash
# Reels-44 (Krisis jaringan listrik / power grid bottleneck): adds the free (CC0) music and your class poster,
# and puts the edit into your Remotion project. Takes about 1-2 minutes. Nothing in your raw files changes.
#
# Run in the Ubuntu window with:
#   bash "/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge/reels44-install.sh"

B="/mnt/c/Users/Thinkpad 13/Videos/remotion-bridge"
P="$HOME/septianus-angga"
MASTER="public/Reels 44.mp4"
PROXY="public/proxy/Reels 44.mp4"
cd "$P" || { echo "Project folder $P not found"; exit 1; }
step() { echo; echo "========== $1 =========="; }

step "1/5 Check that the prepared videos exist"
for f in "$MASTER" "$PROXY"; do
  [ -f "$f" ] || { echo "Missing: $f   Run this first: bash \"$B/reels44-prep.sh\""; exit 1; }
  echo "OK  $f"
done
[ -f "$B/reels44/reels44-words.json" ] || { echo "Missing the subtitle file reels44-words.json. Tell Claude: words missing"; exit 1; }
mkdir -p public/reels44

step "2/5 Music (free to use, CC0)"
if [ -f public/reels44/music.mp3 ]; then
  echo "music.mp3 is already there, keeping it"
else
  SRC=""
  for alt in public/reels42/music.mp3 public/reels40/music.mp3 public/reels38/music.mp3 public/reels36/music.mp3 public/reels34/music.mp3 public/reels33/music.mp3 public/reels31/music.mp3 public/reels30/music.mp3 public/reels28/music.mp3 public/reels26/music.mp3 public/reels24/music.mp3; do
    if [ -f "$alt" ]; then SRC="$alt"; echo "Using the CC0 music you already have: $alt"; break; fi
  done
  [ -n "$SRC" ] || { echo "No earlier music found. Tell Claude: music missing"; exit 1; }
  cp -v "$SRC" public/reels44/music.mp3
fi
echo "   music.mp3 length: $(ffprobe -v error -show_entries format=duration -of csv=p=0 public/reels44/music.mp3) seconds (should be about 62)"

step "3/5 Class poster (the file you gave me) + credits"
if [ -s "$B/reels20/cta-class-v2.png" ]; then
  cp -v "$B/reels20/cta-class-v2.png" public/reels44/cta-class.png
else
  echo "Missing $B/reels20/cta-class-v2.png. Tell Claude: poster missing"; exit 1
fi
cat > public/reels44/CREDITS.txt <<CRED
Reels 44 - credits (all free to use, made for this Reel, or supplied by you)
  Music : the same CC0 track as Reels 34 ("Kuia" by cinameng, OpenGameArt, CC0 - https://opengameart.org/content/kuia)
  Sound effects: whoosh, pop, click, tick, ding, rise - generated for Reels 33 (synthesised tones and filtered noise), no copyright
  Poster: StartHustler class poster supplied by the channel owner (public/reels44/cta-class.png), shown unchanged
Facts on screen (checked 31 Oct 2026):
  Utilities quote 4-10 years to connect Google's data centers: Network World, 15 Jan 2026
  Building a data center shell takes about 18-24 months; about 4 years (US) and about 7 years (N. Virginia, 100 MW) to connect: Electrical Contractor, 17 Aug 2026 (JLL 2026 estimate)
  Large transformers take 2-4 years to get: iMasons 2026, via Electrical Contractor, 17 Aug 2026
  30-50% of large data centers meant to come online in 2026 are expected to be delayed (research figure; causes: power, equipment, local opposition):
    Sightline Climate, via Latitude Media, 24 Feb 2026
  The voice says "tiga perempat ... dari pemerintah"; this is NOT supported by the sources above, so the screen shows the sourced 30-50% instead and the main wait is at the utility company.
  The EBS clip (youtube wnAQCXJYTP8, 08:25-08:33) could not be downloaded here: a drawn illustration card is used instead (labelled "ilustrasi").
  "Modernisasi jaringan" and "krisis energi AI makin parah" are opinions (OPINI); all icons, the gauge and the network drawings are simple illustrations. No data about Indonesia is used.
CRED

step "4/5 Back up the files that change -> backup-reels44/"
mkdir -p backup-reels44
cp -v src/Root.tsx backup-reels44/
cp -v src/thumbs/ReelThumb.tsx src/thumbs/data.ts backup-reels44/ 2>/dev/null

step "5/5 Install the Reels-44 edit (+ the cover)"
mkdir -p src/reels44 src/thumbs public/thumbs
cp -v "$B/to-project/src/Reels44.tsx" src/Reels44.tsx
cp -v "$B/to-project/src/reels44/cues.ts" src/reels44/cues.ts
cp -v "$B/to-project/src/reels44/edit.ts" src/reels44/edit.ts
cp -v "$B/to-project/src/reels44/graphics.tsx" src/reels44/graphics.tsx
mkdir -p scripts
cp "$B/to-project/scripts/add-reels44-to-root.mjs" "$B/to-project/scripts/add-reels44-thumb.mjs" scripts/
node scripts/add-reels44-to-root.mjs || { echo "Could not add Reels-44 to Root.tsx. Tell Claude: root failed"; exit 1; }
node scripts/add-reels44-thumb.mjs || { echo "Could not add the Reels-44 cover. Tell Claude: thumb failed"; exit 1; }
cp -v "$B/reels44/reels44-words.json" public/reels44-words.json
for f in click ding pop rise tick whoosh; do cp -v "$B/reels34/sfx/$f.wav" public/reels44/$f.wav || { echo "Missing sound effect $f.wav. Tell Claude: sfx missing"; exit 1; }; done
# the cover photo: an eyes-open frame of your face from the raw video, already cut for you
cp -v "$B/reels44/face44.jpg" public/thumbs/face44.jpg || { echo "Missing face44.jpg. Tell Claude: face missing"; exit 1; }
mkdir -p "/mnt/c/Users/Thinkpad 13/Videos/Thumbnails"
cp -v "$B/Reels-44-thumbnail.jpg" "/mnt/c/Users/Thinkpad 13/Videos/Thumbnails/Reels-44-thumbnail.jpg"

echo
echo "DONE."
echo "To get a quick preview MP4 (half size, about 4-6 min):"
echo "   bash \"$B/reels44-preview.sh\""
