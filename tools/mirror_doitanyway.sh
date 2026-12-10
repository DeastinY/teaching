#!/usr/bin/env bash
# Mirror Do It Anyway (https://doitanyway.eu, served by Cloudflare Pages) at
# https://www.richardpolzin.com/do-it-anyway/.
#
# Builds the web app from the committed HEAD of its checkout (~/doitanyway, or $DOITANYWAY) for the
# address /do-it-anyway/, puts the result into do-it-anyway/ here, commits that folder on main and
# pushes, then puts the same folder on gh-pages and pushes, touching nothing else of the site. The
# site's own ./deploy.sh mirrors main onto gh-pages, so the folder survives the next deploy.
#
# The mirror is the same build as the live site (with accounts; the front page only exists there),
# with two differences: no reminders (the reminder Worker is not asked from this address) and its
# canonical links point at doitanyway.eu. Google sign-in works here only once www.richardpolzin.com is
# an authorised domain in the Firebase console (Authentication, Settings).
#
# Needs: pnpm and the checkout's node_modules, and Google Chrome for the prerender step.
#
#   tools/mirror_doitanyway.sh
set -euo pipefail

SITE=$(cd "$(dirname "$0")/.." && pwd)
APP=${DOITANYWAY:-$HOME/doitanyway}
FOLDER=do-it-anyway
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

[ "$(git -C "$SITE" rev-parse --abbrev-ref HEAD)" = main ] || { echo "the site is not on main"; exit 1; }
git -C "$SITE" fetch --quiet origin
[ "$(git -C "$SITE" rev-list --count HEAD..origin/main)" = 0 ] || { echo "the site is behind origin/main; pull first"; exit 1; }

WORK=$(mktemp -d)
cleanup() {
  git -C "$APP" worktree remove --force "$WORK/app" >/dev/null 2>&1 || true
  git -C "$SITE" worktree remove --force "$WORK/served" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "==> building Do It Anyway $(git -C "$APP" rev-parse --short HEAD) for /$FOLDER/"
git -C "$APP" worktree add --detach --quiet "$WORK/app" HEAD
ln -s "$APP/node_modules" "$WORK/app/node_modules"
(cd "$WORK/app" && CHROMIUM="$CHROME" BASE_PATH="/$FOLDER/" PUSH_URL= pnpm build > "$WORK/build.log" 2>&1) \
  || { tail -20 "$WORK/build.log"; exit 1; }
rm -f "$WORK/app/dist/_redirects"   # Cloudflare's; GitHub Pages ignores it

echo "==> $FOLDER/ on main"
rm -rf "${SITE:?}/$FOLDER"
cp -R "$WORK/app/dist" "$SITE/$FOLDER"
git -C "$SITE" add --all -- "$FOLDER"
if [ -n "$(git -C "$SITE" status --porcelain -- "$FOLDER")" ]; then
  git -C "$SITE" commit --quiet -m "Mirror Do It Anyway $(git -C "$APP" rev-parse --short HEAD)" -- "$FOLDER"
  git -C "$SITE" push --quiet origin main
fi

echo "==> $FOLDER/ on gh-pages"
git -C "$SITE" worktree add --quiet "$WORK/served" gh-pages
git -C "$WORK/served" pull --quiet --ff-only origin gh-pages
git -C "$WORK/served" rm -rq --ignore-unmatch "$FOLDER"
git -C "$WORK/served" checkout main -- "$FOLDER"
git -C "$WORK/served" add --all -- "$FOLDER"
if [ -n "$(git -C "$WORK/served" status --porcelain)" ]; then
  git -C "$WORK/served" commit --quiet -m "Deploy $(git -C "$SITE" rev-parse --short HEAD) from main ($FOLDER/ only)"
fi
if [ "$(git -C "$WORK/served" rev-parse HEAD)" != "$(git -C "$WORK/served" rev-parse origin/gh-pages)" ]; then
  git -C "$WORK/served" push --quiet origin gh-pages
  echo "==> published: https://www.richardpolzin.com/$FOLDER/ (within a minute or two)"
else
  echo "==> gh-pages already up to date"
fi
