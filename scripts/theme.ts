import { spawnSync } from "node:child_process";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = `${ROOT}/stone.json`;
const DATA_ROOT = process.env.T3CODE_HOME ?? `${process.env.HOME}/.t3`;
const INSTALLED = `${DATA_ROOT}/userdata/themes/stone.json`;

const read = (path: string) => readFile(`${ROOT}/${path}`, "utf8");

async function render() {
  const colors = JSON.parse(await read("theme/colors.json"));
  const css = [await read("theme/app.css"), await read("theme/chat.css"), await read("theme/panel.css"), await read("theme/diff.css")].map((part) => part.trim()).join("\n\n");

  return `${JSON.stringify({ ...colors, css }, null, 2)}\n`;
}

/** App CSS names, excluding properties defined and consumed by the theme. */
function borrowedNames(css: string) {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors = [...code.matchAll(/(?:^|})([^{}]+)\{/g)].map(([, selector]) => selector ?? "").join("\n");
  const declared = new Set([...code.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name ?? ""));
  const read = new Set([...code.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name]) => name ?? ""));

  return [
    // A class such as `@container/diff-header` is written `.\@container\/diff-header` in a selector.
    ...[...selectors.matchAll(/(?<![\w-])\.((?:\\.|[\w-])+)/g)].map(([, name]) => (name ?? "").replace(/\\(.)/g, "$1")),
    ...[...selectors.matchAll(/\[class[*^$~|]?="([^"]+)"\]/g)].map(([, name]) => name ?? ""),
    ...[...selectors.matchAll(/\[(data-[\w-]+)/g)].map(([, name]) => name ?? ""),
    ...(selectors.includes("diffs-container") ? ["diffs-container"] : []),
    ...[...new Set([...declared, ...read])].filter((name) => !(declared.has(name) && read.has(name))),
  ]
    .filter((name, index, names) => names.indexOf(name) === index)
    .sort();
}

async function build() {
  await writeFile(OUTPUT, await render());
  console.log("wrote stone.json");
}

async function install() {
  await build();
  const { status } = spawnSync("sh", [`${ROOT}/apply.sh`], { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

async function doctor() {
  let healthy = true;
  const built = await render();
  const installed = await readFile(INSTALLED, "utf8").catch(() => null);

  if (installed !== built) {
    healthy = false;
    console.log(`${INSTALLED} is missing or out of date; run \`make setup\``);
  } else {
    console.log(`${INSTALLED} is up to date`);
  }

  const names = borrowedNames(JSON.parse(built).css);
  const apps = (await readdir("/Applications").catch(() => [] as string[])).filter(
    (name) => name.startsWith("T3 Code") && name.endsWith(".app"),
  );

  for (const app of apps) {
    // ASAR stores these assets uncompressed.
    const bundle = await readFile(`/Applications/${app}/Contents/Resources/app.asar`);
    const missing = names.filter((name) => !bundle.includes(name));

    if (missing.length > 0) healthy = false;
    console.log(
      missing.length === 0
        ? `${app}: all ${names.length} borrowed names found`
        : `${app}: no longer has ${missing.join(", ")}`,
    );
  }

  if (!healthy) process.exit(1);
}

const commands: Record<string, () => Promise<void>> = { build, install, doctor };
const command = commands[process.argv[2] ?? ""];

if (!command) {
  console.error("usage: node scripts/theme.ts <build|install|doctor>");
  process.exit(1);
}

await command();
