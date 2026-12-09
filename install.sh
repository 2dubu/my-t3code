#!/bin/sh
# Installs my-t3code on this Mac: the Stone theme, the launcher app, and the Raycast extension.
# Safe to run again; `Sync My T3 Code` does after pulling.
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
. "$root/launcher/find-app.sh"

find_t3_app >/dev/null || {
  echo "Install T3 Code in Applications and open it once, then run this again." >&2
  exit 1
}
node=$(command -v node) || {
  echo "Node.js 22.18 or later is required." >&2
  exit 1
}

mkdir -p "$HOME/.config/my-t3code"
cat > "$HOME/.config/my-t3code/config" <<CONFIG
MY_T3CODE_ROOT="$root"
MY_T3CODE_NODE="$node"
CONFIG
echo "Wrote ~/.config/my-t3code/config"

"$root/apply.sh"
"$root/launcher/install.sh"

cd "$root/raycast"
npm ci --no-audit --no-fund
npm run install:local
echo "Installed the Raycast extension"

cat <<'NEXT'

Next, on a new Mac:
  1. In Raycast, run Import Extension and select the raycast folder of this checkout.
  2. Drag ~/Applications/My T3 Code.app to the Dock in place of T3 Code.
NEXT
