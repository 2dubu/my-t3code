#!/bin/sh
set -eu

theme_root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
t3_command="$HOME/.t3/bin/t3"

if [ ! -x "$t3_command" ]; then
  t3_command=$(command -v t3 || true)
fi

if [ -z "$t3_command" ]; then
  echo "T3 CLI not found. Open T3 Code once, then run this script again." >&2
  exit 1
fi

exec "$t3_command" theme set "$theme_root/stone.json" --id stone
