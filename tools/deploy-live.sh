#!/bin/bash
# Publish the clean LIVE site from this repo to both live addresses:
#   scoreflightgolf.com (repo TonyMeuse/scoreflightgolf) and scoreflight.ca (repo TonyMeuse/scoreflight-ca).
# Same files as the demo, but with tools/live-config.js as config.js and each site's own address (CNAME).
# preview.mp4 / preview.jpg (Coming Soon video) live only in the site repos, not here.
set -e
SRC="$(cd "$(dirname "$0")/.." && pwd)"
publish(){   # $1 = GitHub repo name, $2 = local folder, $3 = web address
  local REPO="$1" DST="$2" DOMAIN="$3"
  [ -d "$DST/.git" ] || git clone -q "https://github.com/TonyMeuse/$REPO.git" "$DST"
  (cd "$DST" && git pull -q --rebase) || true
  rsync -a --delete --exclude .git --exclude .claude --exclude supabase --exclude tools --exclude config.js --exclude CNAME --exclude '*.md' --exclude preview.mp4 --exclude preview.jpg "$SRC/" "$DST/"
  cp "$SRC/tools/live-config.js" "$DST/config.js"
  echo "$DOMAIN" > "$DST/CNAME"
  printf 'User-agent: *\nDisallow: /\n' > "$DST/robots.txt"
  cd "$DST"
  git add -A
  if git diff --cached --quiet; then echo "$DOMAIN: nothing to publish"; else
    git commit -qm "Publish $(cat version.txt) from scoreflight"; git push -q; echo "$DOMAIN published: $(cat version.txt)"; fi
  cd "$SRC"
}
publish scoreflightgolf "$HOME/Developer/scoreflightgolf-site" scoreflightgolf.com
publish scoreflight-ca  "$HOME/Developer/scoreflight-ca-site"  scoreflight.ca
