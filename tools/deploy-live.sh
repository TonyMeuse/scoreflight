#!/bin/bash
# Publish the clean LIVE site (scoreflightgolf.com) from this repo.
# Same files as the demo, but with tools/live-config.js as config.js and the custom domain.
# preview.mp4 / preview.jpg (Coming Soon video) live only in the site repo, not here.
set -e
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DST="$HOME/Developer/scoreflightgolf-site"
[ -d "$DST/.git" ] || git clone -q https://github.com/TonyMeuse/scoreflightgolf.git "$DST"
cd "$DST" && git pull -q --rebase || true
rsync -a --delete --exclude .git --exclude .claude --exclude supabase --exclude tools --exclude config.js --exclude CNAME --exclude '*.md' --exclude preview.mp4 --exclude preview.jpg "$SRC/" "$DST/"
cp "$SRC/tools/live-config.js" "$DST/config.js"
echo "scoreflightgolf.com" > "$DST/CNAME"
printf 'User-agent: *\nDisallow: /\n' > "$DST/robots.txt"
cd "$DST"
git add -A
if git diff --cached --quiet; then echo "live site: nothing to publish"; exit 0; fi
git commit -qm "Publish $(cat version.txt) from scoreflight"
git push -q
echo "live site published: $(cat version.txt)"
