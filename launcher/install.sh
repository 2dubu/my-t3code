#!/bin/sh
# Creates ~/Applications/My T3 Code.app, a Dock-friendly shortcut to launch.sh.
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bundle="$HOME/Applications/My T3 Code.app"
. "$root/launcher/find-app.sh"

app=$(find_t3_app) || {
  echo "T3 Code is not installed in Applications." >&2
  exit 1
}

rm -rf "$bundle"
mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources"
cp "$app/Contents/Resources/$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIconFile' "$app/Contents/Info.plist" | sed 's/\.icns$//').icns" \
  "$bundle/Contents/Resources/AppIcon.icns"

cat > "$bundle/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>My T3 Code</string>
  <key>CFBundleIdentifier</key><string>io.github.2dubu.my-t3code</string>
  <key>CFBundleExecutable</key><string>my-t3code</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
PLIST

# The app reads the checkout's location from the config `install.sh` writes, so moving
# the checkout only needs `install.sh` again.
cat > "$bundle/Contents/MacOS/my-t3code" <<'SCRIPT'
#!/bin/sh
. "$HOME/.config/my-t3code/config"
exec "$MY_T3CODE_ROOT/launcher/launch.sh"
SCRIPT
chmod +x "$bundle/Contents/MacOS/my-t3code"

echo "Installed $bundle"
