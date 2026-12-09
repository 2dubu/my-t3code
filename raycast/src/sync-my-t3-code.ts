import { Toast, showToast } from "@raycast/api";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export default async function Command() {
  const toast = await showToast({ style: Toast.Style.Animated, title: "Syncing My T3 Code" });

  try {
    await run(
      "/bin/sh",
      ["-c", '. "$HOME/.config/my-t3code/config" && cd "$MY_T3CODE_ROOT" && git pull --ff-only && ./install.sh'],
      { env: { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ""}` } },
    );
    toast.style = Toast.Style.Success;
    toast.title = "My T3 Code is up to date";
  } catch (error) {
    toast.style = Toast.Style.Failure;
    toast.title = "Sync failed";
    toast.message = (error as { stderr?: string }).stderr?.trim().split("\n").pop() ?? String(error);
  }
}
