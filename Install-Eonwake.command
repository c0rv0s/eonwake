#!/bin/bash
# Install this local build for the current user without touching any campaign data.
set -eu
cd "$(dirname "$0")"
app="$PWD/build/Eonwake.app"
dest="$HOME/Applications/Eonwake.app"
if [ ! -x "$app/Contents/MacOS/Eonwake" ] || ! cmp -s Native/Eonwake.html "$app/Contents/Resources/Eonwake.html"; then
  bash Tools/mac.sh --bundled
fi
/usr/bin/codesign --verify --strict "$app"
/bin/mkdir -p "$HOME/Applications"
if [ -e "$dest" ]; then
  bundle=$(/usr/bin/plutil -extract CFBundleIdentifier raw -o - "$dest/Contents/Info.plist")
  if [ "$bundle" != 'games.eonwake.campaign' ] || [ -L "$dest" ]; then
    echo "A different app already uses $dest. Installation stopped."
    exit 1
  fi
fi
stage=$(/usr/bin/mktemp -d "$HOME/Applications/.eonwake.XXXXXX")
/usr/bin/ditto "$app" "$stage/Eonwake.app"
/usr/bin/codesign --verify --strict "$stage/Eonwake.app"
if [ -e "$dest" ]; then
  backup="$HOME/.Trash/Eonwake-$(date +%Y%m%d-%H%M%S)-$$.app"
  /bin/mv "$dest" "$backup"
fi
if ! /bin/mv "$stage/Eonwake.app" "$dest"; then
  if [ -n "${backup:-}" ]; then /bin/mv "$backup" "$dest"; fi
  exit 1
fi
/bin/rmdir "$stage"
echo "Installed Eonwake $(/usr/bin/plutil -extract CFBundleShortVersionString raw -o - "$dest/Contents/Info.plist")"
/usr/bin/open "$dest"
