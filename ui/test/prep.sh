#!/bin/bash
# 確かめの用意：このリポジトリの画面と暗号データを、/home/user/app に並べる
set -e
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; BASE="${BASE:-/home/user/app}"
mkdir -p "$BASE"/{site,rel,up,shot} /tmp/ui/fontcache
[ "$REPO/ui" = "$BASE" ] || cp -r "$REPO"/ui/{build.mjs,src,test} "$BASE"/
for d in site rel up; do ln -sfn "$REPO/enc" "$BASE/$d/enc"; ln -sfn "$REPO/icons" "$BASE/$d/icons"; done
ln -sfn "$REPO/sw.js" "$BASE/rel/sw.js"; ln -sfn "$REPO/manifest.webmanifest" "$BASE/rel/manifest.webmanifest"; cp "$REPO/manifest.webmanifest" "$BASE/up/"
node "$BASE/build.mjs" "$BASE/site/index.html" --proto; node "$BASE/build.mjs" "$BASE/rel/index.html"
# 前の画面（2026-12-29 の入れかえの前）
git -C "$REPO" show 86aa02e:index.html > "$BASE/old-index.html"; git -C "$REPO" show 86aa02e:sw.js > "$BASE/old-sw.js"
# 文字の形（フォント）の一覧。1回だけ取ってくる
F="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=JetBrains+Mono:wght@500;700&display=swap"
[ -s /tmp/ui/fonts.css ] || curl -sSf -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" "$F" -o /tmp/ui/fonts.css
echo "用意できました：cd $BASE/test && node t5.cjs"
