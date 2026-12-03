# t3code-stone-theme

Stone for [T3 Code](https://github.com/pingdotgg/t3code),.

## Install

```sh
gh repo clone 2dubu/t3code-stone-theme
cd t3code-stone-theme
mkdir -p ~/.t3/userdata/themes
cp stone.json ~/.t3/userdata/themes/stone.json
```

Select Stone in **Settings → Appearance**. If already selected, switch to another theme and back. The diff uses your selected code font.

No build step is required. Copy the file rather than symlinking it. To update, run `git pull --ff-only` and copy it again.

## Files

| File | Description |
| --- | --- |
| [theme/colors.json](theme/colors.json) | Stone light and dark colors. |
| [theme/chat.css](theme/chat.css) | Chat styles. |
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
