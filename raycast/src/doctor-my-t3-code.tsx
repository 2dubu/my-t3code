import { Detail } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// Each check prints its own lines; a failing check still shows what it printed.
const CHECKS = [
  {
    title: "Theme",
    script: 'cd "$MY_T3CODE_ROOT" && "$MY_T3CODE_NODE" scripts/theme.ts doctor',
  },
  {
    title: "Launcher",
    script: 'test -x "$HOME/Applications/My T3 Code.app/Contents/MacOS/my-t3code" && echo "My T3 Code.app is installed" || { echo "My T3 Code.app is missing; run Sync My T3 Code"; exit 1; }',
  },
  {
    title: "Features",
    script:
      'ps -axo command= | grep -F "$MY_T3CODE_ROOT/inject/run.mjs" | grep -vq grep && echo "Injected into the running T3 Code" || echo "Not injected; open T3 Code with Open My T3 Code"; echo; tail -n 8 "$HOME/Library/Logs/my-t3code.log" 2>/dev/null',
  },
];

async function check(script: string) {
  try {
    const { stdout } = await run("/bin/sh", ["-c", `. "$HOME/.config/my-t3code/config" && ${script}`]);
    return { ok: true, output: stdout.trim() };
  } catch (error) {
    const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
    return { ok: false, output: `${stdout}${stderr}`.trim() || String(error) };
  }
}

export default function Command() {
  const { data, isLoading } = usePromise(() => Promise.all(CHECKS.map(({ script }) => check(script))));

  const markdown = data
    ? CHECKS.map(({ title }, index) => `## ${data[index].ok ? "OK" : "Needs attention"} · ${title}\n\n\`\`\`\n${data[index].output}\n\`\`\``).join("\n\n")
    : "";

  return <Detail isLoading={isLoading} markdown={markdown} />;
}
