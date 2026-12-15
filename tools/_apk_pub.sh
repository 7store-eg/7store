#!/usr/bin/env bash
set -u
src="/downloads/7Save-Share-1.0-356ce55d.apk"
echo "--- source ---"
ls -l "$src"
sha256sum "$src"
head -c 4 "$src" | xxd | head -1
cd /home/sandbox/7store || exit 1
cp "$src" dl/7Save-Share-1.0.apk
sha256sum dl/7Save-Share-1.0.apk
echo "--- _headers current ---"
cat _headers
