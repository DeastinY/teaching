#!/usr/bin/env bash
# Build the slide deck and publish the site.
#
# GitHub Pages serves this repo from the *gh-pages* branch, not main
# (Settings > Pages: branch gh-pages, path /), so committing to main alone
# changes nothing on the live site. This script refreshes the copies of the
# two static decks that ship (the Git workshop at
# /version-control-for-researchers/ and the HPC workshop at
# /hpc-for-medical-research/), and mirrors everything onto gh-pages minus the
# sources that should not be published.
#
# Both decks are static: no build step, the page reads its slides at run time.
# The older Slidev Git deck and the Reveal.js HPC deck in clusterintro/ are
# kept; only clusterintro/ still ships, at its old address.
#
#   ./deploy.sh            refresh, publish, and push
#   ./deploy.sh --dry-run  refresh and stage, show the diff, push nothing
set -euo pipefail

cd "$(dirname "$0")"
# source folder -> published folder, one pair per deck
DECKS=(
  "git/version-control-for-researchers-slides:version-control-for-researchers"
  "hpc/hpc-medical-research-slides:hpc-for-medical-research"
)
DRY=${1:-}

# paths that live in the repo but must never reach the published branch
NOT_PUBLISHED=(git hpc tools posts deploy.sh)

# posts/ is source and never ships; blog/ is what the site actually serves, so
# rebuild it here. If this changes anything, the dirty-tree check below stops
# the deploy and asks for a commit — same contract as the deck.
echo "==> building the blog"
if python3 -c 'import markdown' >/dev/null 2>&1; then
  python3 tools/build_blog.py
else
  uv run tools/build_blog.py
fi

# Taken from the commit, not the working tree, so what ships is exactly what
# is in history and stray local files (an unused image, a .DS_Store) stay home.
for pair in "${DECKS[@]}"; do
  DECK=${pair%%:*}; OUT=${pair##*:}
  echo "==> refreshing $OUT/"
  rm -rf "$OUT"
  mkdir "$OUT"
  git archive "HEAD:$DECK" | tar -x -C "$OUT"
  rm -f "$OUT/present.sh" "$OUT/README.md"    # local-only: the server script and its notes
done

# gh-pages is mirrored from the committed branch, so anything still sitting in
# the working tree would build here but never actually ship. Stop instead.
if [ -n "$(git status --porcelain)" ]; then
  echo
  echo "The working tree has uncommitted changes:"
  git status --short | sed 's/^/    /'
  echo
  echo "gh-pages is published from the committed branch, so these would not ship."
  echo "Commit them (the rebuilt deck folders included), then run ./deploy.sh again."
  [ "$DRY" = "--dry-run" ] || exit 1
fi

echo "==> mirroring onto gh-pages"
WT=$(mktemp -d)
trap 'git worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT
git worktree add --quiet "$WT" gh-pages
git -C "$WT" pull --quiet --ff-only origin gh-pages 2>/dev/null || true

SRC=$(git rev-parse --abbrev-ref HEAD)
# replace the branch contents wholesale so deletions propagate too
git -C "$WT" rm -rq --ignore-unmatch .
git -C "$WT" checkout "$SRC" -- .
for p in "${NOT_PUBLISHED[@]}"; do
  git -C "$WT" rm -rq --cached --ignore-unmatch "$p"
  rm -rf "${WT:?}/$p"
done
git -C "$WT" add -A

if git -C "$WT" diff --cached --quiet; then
  echo "==> gh-pages already up to date, nothing to publish"
  exit 0
fi

echo "==> changes to publish:"
git -C "$WT" diff --cached --stat | tail -8

if [ "$DRY" = "--dry-run" ]; then
  echo "==> dry run, not committing or pushing"
  exit 0
fi

git -C "$WT" commit -qm "Deploy $(git rev-parse --short "$SRC") from $SRC"
git -C "$WT" push -q origin gh-pages
echo "==> published: https://www.richardpolzin.com/"
