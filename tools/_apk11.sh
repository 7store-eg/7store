#!/usr/bin/env bash
set -u
src="/downloads/7Save-Share-1.1-7bce1bdc.apk"
echo "--- source ---"
ls -l "$src"
sha256sum "$src"
echo "expected 03580bda6a1b66d1d4533b2fa3390b9af3b9a19b7158239324885e7f8555e9e9"
cd /home/sandbox/7store || exit 1
cp "$src" dl/7Save-Share-1.1.apk
git rm -q dl/7Save-Share-1.0.apk
ls -l dl/
sha256sum dl/7Save-Share-1.1.apk
