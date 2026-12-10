#!/bin/sh
set -eu

theme_root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
themes="${T3CODE_HOME:-$HOME/.t3}/userdata/themes"
t3_command="$HOME/.t3/bin/t3"

if [ ! -x "$t3_command" ]; then
  t3_command=$(command -v t3 || true)
fi

if [ -z "$t3_command" ]; then
  echo "T3 CLI not found. Open T3 Code once, then run this script again." >&2
  exit 1
fi

# T3 Code lists the theme files in this folder. Copying installs Stone without selecting it, so a
# different theme in use stays as it is.
mkdir -p "$themes"
cp "$theme_root/stone.json" "$themes/stone.json"

# On its own line, so that a failing command stops the script instead of reading as "no theme".
shown=$("$t3_command" theme show)

# Stone is selected when it is in use already, which makes the running app load its new version,
# and when no theme is, as on a new Mac. Any other answer, one this script cannot read included,
# leaves the selection alone.
case "$shown" in
  *'Environment theme: "stone".'* | *'Environment theme: not set.'*)
    "$t3_command" theme set stone
    ;;
  *)
    echo "Stone is installed but not selected, as another theme is in use. To select it, run: t3 theme set stone"
    ;;
esac
