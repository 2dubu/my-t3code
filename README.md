# t3code-stone-theme

Stone for [T3 Code](https://github.com/pingdotgg/t3code),.

## Install

Open T3 Code once, then run:

```sh
gh repo clone 2dubu/t3code-stone-theme
cd t3code-stone-theme
./apply.sh
```

Installs and selects Stone through the T3 CLI. No build step is required. The diff uses your selected code font.

## Update

```sh
git pull --ff-only && ./apply.sh
```

The theme is stored outside the app and survives normal T3 updates. Internal CSS changes may require a theme update.

## Files

| File | Description |
| --- | --- |
| [apply.sh](apply.sh) | Install and select the theme. |
| [theme/colors.json](theme/colors.json) | Stone light and dark colors. |
| [theme/chat.css](theme/chat.css) | Chat and panel styles. |
| [theme/diff.css](theme/diff.css) | Diff typography and colors. |
| [stone.json](stone.json) | Generated theme. |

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

Checks the installed file and CSS names in macOS app bundles. Review a diff after app updates to confirm the styles still apply.
