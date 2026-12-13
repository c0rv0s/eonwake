#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [[ "${1:-}" != '--bundled' ]]; then
  node Tools/bundle.mjs
fi
test -s Native/Eonwake.html
app="build/Eonwake.app"
mkdir -p "$app/Contents/"{Resources,MacOS} build/ModuleCache
cp Native/MacInfo.plist "$app/Contents/Info.plist"
cp Native/Eonwake.html "$app/Contents/Resources/"
if [ -f Native/Eonwake.icns ]; then cp Native/Eonwake.icns "$app/Contents/Resources/"; fi
swiftc -module-cache-path "$PWD/build/ModuleCache" -target "$(uname -m)-apple-macosx14.0" -O -parse-as-library Native/Eonwake.swift -o "$app/Contents/MacOS/Eonwake"
codesign --force --sign - "$app"
codesign --verify --strict --verbose=2 "$app"
