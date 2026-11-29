#!/usr/bin/env bash
# Publishes the static build to the gh-pages branch for the optional live link.
# The live site holds no family data: photos, recordings and history stay in each visitor's own browser.
set -euo pipefail

cd "$(dirname "$0")/.."
repo_url=$(git remote get-url origin)
sha=$(git rev-parse --short HEAD)
out=$(mktemp -d)

npm run typecheck
VITE_BASE=/nivad/ npx vite build --outDir "$out" --emptyOutDir
# These three files are gitignored family portraits. Vite still copies public/.
rm -f "$out/demo/son.jpg" "$out/demo/daughter-in-law.jpg" "$out/demo/grandson.jpg"
cp "$out/index.html" "$out/404.html"
touch "$out/.nojekyll"

cd "$out"
git init -q -b gh-pages
git add -A
git -c user.name="nivad-deploy" -c user.email="nivad-deploy@users.noreply.github.com" commit -q -m "deploy: main@${sha}"
git push -q -f "$repo_url" gh-pages
echo "deployed main@${sha} to gh-pages"
