#!/usr/bin/env bash
# Publishes the static build to the gh-pages branch for the optional live link.
# The live site holds no family data: photos, recordings and history stay in each visitor's own browser.
set -euo pipefail

cd "$(dirname "$0")/.."
root=$(pwd)
repo_url=$(git remote get-url origin)
sha=$(git rev-parse --short HEAD)
out=$(mktemp -d)
stash=$(mktemp -d)
portraits=(public/demo/son.jpg public/demo/daughter-in-law.jpg public/demo/grandson.jpg)

# Vite bundles every jpg under public/demo, including gitignored family portraits.
restore_portraits() {
  local f
  for f in "${portraits[@]}"; do
    if [[ -f "$stash/$f" ]]; then
      mkdir -p "$root/$(dirname "$f")"
      mv "$stash/$f" "$root/$f"
    fi
  done
  rm -rf "$stash"
}
trap restore_portraits EXIT

for f in "${portraits[@]}"; do
  if [[ -f $f ]]; then
    mkdir -p "$stash/$(dirname "$f")"
    mv "$f" "$stash/$f"
  fi
done

npm run typecheck
VITE_BASE=/nivad/ npx vite build --outDir "$out" --emptyOutDir
rm -f "$out/demo/son.jpg" "$out/demo/daughter-in-law.jpg" "$out/demo/grandson.jpg"
if find "$out" -iname 'son*.jpg' -o -iname 'grandson*.jpg' -o -iname 'daughter-in-law*.jpg' | grep -q .; then
  echo "family portrait leaked into the pages build" >&2
  exit 1
fi
# Validate the actual Pages artifact, including the worker's hashed entry point.
VITE_BASE=/nivad/ node scripts/check-dist-invariants.mjs "$out"
cp "$out/index.html" "$out/404.html"
touch "$out/.nojekyll"

cd "$out"
git init -q -b gh-pages
git add -A
git -c user.name="nivad-deploy" -c user.email="nivad-deploy@users.noreply.github.com" commit -q -m "deploy: main@${sha}"
git push -q -f "$repo_url" gh-pages
echo "deployed main@${sha} to gh-pages"
