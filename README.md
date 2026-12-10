# my-t3code

Personal customizations for [T3 Code](https://github.com/pingdotgg/t3code): the Stone theme, plus injected features that a theme cannot reach.

## Install

Requires macOS with the Xcode command line tools, T3 Code in Applications (opened once), and Node.js 22.18+.

```sh
gh repo clone 2dubu/my-t3code
cd my-t3code
make setup
```

This applies the theme and creates `~/Applications/My T3 Code.app`. Open My T3 Code from Spotlight, or drag it to the Dock in place of T3 Code.

For the [Raycast](https://www.raycast.com) commands below, also run `make setup-raycast`. It registers the extension; Raycast must be running and signed in.

## Raycast commands

| Command | Description |
| --- | --- |
| Sync My T3 Code | Pull this repository and run `make setup`, which also updates these commands. |
| Doctor My T3 Code | Check the theme, the launcher, and the injection. |

## How it works

The theme is a regular T3 Code theme stored outside the app, so it survives updates.

Features in `inject/features/` cannot be expressed as a theme. The launcher starts T3 Code with a private DevTools pipe and keeps them injected; edits reload without a restart. Opening the regular app, or the restart after an update, runs T3 Code without them until you open My T3 Code again. Logs go to `~/Library/Logs/my-t3code.log`.

## Files

| File | Description |
| --- | --- |
| [Makefile](Makefile) | `make setup` and `make setup-raycast`. |
| [apply.sh](apply.sh) | Install the theme, and select it unless another is in use. |
| [theme](theme) | Theme colors and CSS: `app.css` for the whole app, `chat.css`, `panel.css` for the right panel's tabs, and `diff.css`. |
| [stone.json](stone.json) | Generated theme. |
| [inject](inject) | Injector and injected features. |
| [launcher](launcher) | Launcher app and launch script. |
| [raycast](raycast) | Raycast extension. |

## Edit

Edit `theme/`, then rebuild and install the theme:

```sh
node scripts/theme.ts install
```

Commit the generated `stone.json` with source changes. Syntax highlighting remains controlled by T3 Code.

## Credits

- The Stone colors come from the palette of [Material Stone](https://github.com/te6-in/material-stone) by te6-in.
- The file type icons and their colors in diff headers are T3 Code's own, from its file tree ([MIT](https://github.com/pingdotgg/t3code/blob/main/LICENSE)).
