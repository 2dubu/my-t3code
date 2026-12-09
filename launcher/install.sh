#!/bin/sh
# Creates ~/Applications/My T3 Code.app, a Dock-friendly shortcut to launch.sh.
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bundle="$HOME/Applications/My T3 Code.app"
node=$(command -v node || true)

if [ -z "$node" ]; then
  echo "Node.js not found. Install it, then run this again." >&2
  exit 1
fi

rm -rf "$bundle"
mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources"
cp "/Applications/T3 Code (Beta).app/Contents/Resources/icon.icns" "$bundle/Contents/Resources/AppIcon.icns"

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

cat > "$bundle/Contents/MacOS/my-t3code" <<SCRIPT
#!/bin/sh
MY_T3CODE_NODE="$node" exec "$root/launcher/launch.sh"
SCRIPT
chmod +x "$bundle/Contents/MacOS/my-t3code"

echo "Installed $bundle. Drag it to the Dock in place of T3 Code."
