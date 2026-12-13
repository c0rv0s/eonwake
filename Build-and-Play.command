#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [[ "$(uname)" != Darwin ]]; then
  printf '%s\n' 'Open Native/Eonwake.html in your browser to play.'
  exit 0
fi
if xcrun --find swiftc >/dev/null 2>&1; then
  if bash Tools/mac.sh --bundled; then
    open -n "$PWD/build/Eonwake.app"
    exit 0
  fi
fi
printf '%s\n' 'Opening the browser edition. The browser and Mac app keep separate saves.'
open "$PWD/Native/Eonwake.html"
