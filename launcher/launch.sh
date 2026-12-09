#!/bin/sh
# Starts T3 Code with my-t3code injected, restarting a plain copy if one is open.
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
config="$HOME/.config/my-t3code/config"
# shellcheck disable=SC1090
[ -f "$config" ] && . "$config"
. "$root/launcher/find-app.sh"

app=$(find_t3_app) || {
  osascript -e 'display alert "My T3 Code" message "T3 Code is not installed in Applications."'
  exit 1
}
app_name=$(basename "$app" .app)
app_binary="$app/Contents/MacOS/$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
node=${MY_T3CODE_NODE:-$(command -v node || echo /opt/homebrew/bin/node)}

app_running() { ps -axo comm= | sed 's/^ *//' | grep -Fxq "$app_binary"; }
injector_running() { ps -axo command= | grep -F "$root/inject/run.mjs" | grep -vq grep; }

if app_running; then
  if injector_running; then
    open -a "$app"
    exit 0
  fi

  answer=$(osascript -e 'button returned of (display dialog "T3 Code is running without my-t3code. Restart it now? Running agent turns will stop." buttons {"Cancel", "Restart"} default button "Restart" with title "My T3 Code")' 2>/dev/null || true)
  [ "$answer" = "Restart" ] || exit 0

  osascript -e "tell application \"$app_name\" to quit"
  for _ in $(seq 1 60); do
    app_running || break
    sleep 0.5
  done
  if app_running; then
    osascript -e 'display alert "My T3 Code" message "T3 Code did not quit. Quit it manually and try again."'
    exit 1
  fi
fi

exec "$node" "$root/inject/run.mjs" --detach --app "$app_binary"
