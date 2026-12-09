# my-t3code

Personal customizations for [T3 Code](https://github.com/pingdotgg/t3code): the Stone theme, plus injected features that a theme cannot reach.

## Theme

Open T3 Code once, then run:

```sh
gh repo clone 2dubu/my-t3code
cd my-t3code
./apply.sh
```

Installs and selects Stone through the T3 CLI. No build step is required. The diff uses your selected code font.

The theme is stored outside the app and survives normal T3 updates.

## Features

Features in `inject/features/` run inside T3 Code. Install the launcher once:

```sh
./launcher/install.sh
```

Then open T3 Code with `~/Applications/My T3 Code.app` instead of the regular app. Drag it to the Dock in its place. To launch from [Raycast](https://www.raycast.com), add the `raycast` folder as a script directory.

The launcher starts T3 Code with a private DevTools pipe and keeps the features injected. Feature changes reload without restarting. Logs go to `~/Library/Logs/my-t3code.log`.

Opening the regular app, or restarting after an update, runs T3 Code without the features. Open the launcher again to restore them.

## Files

| File | Description |
| --- | --- |
| [apply.sh](apply.sh) | Install and select the theme. |
| [theme/colors.json](theme/colors.json) | Stone light and dark colors. |
| [theme/chat.css](theme/chat.css) | Chat and panel styles. |
| [theme/diff.css](theme/diff.css) | Diff typography and colors. |
| [stone.json](stone.json) | Generated theme. |
| [inject/run.mjs](inject/run.mjs) | Start T3 Code and inject the features. |
| [inject/features](inject/features) | Injected features. |
| [launcher](launcher) | Launcher app and launch script. |
| [raycast](raycast) | Raycast script command. |

## Edit

Edit `theme/`, then build and install with [Bun](https://bun.sh):

```sh
bun run install-theme
```

Commit the generated `stone.json` with source changes. Syntax highlighting remains controlled by T3 Code.

## Check

```sh
bun run doctor
```

Checks the installed theme and CSS names in macOS app bundles. Review a diff after app updates to confirm the styles still apply.
