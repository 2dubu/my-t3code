import { showHUD } from "@raycast/api";
import { spawn } from "node:child_process";

export default async function Command() {
  // `launch.sh` may ask whether to restart T3 Code, so it runs on its own and outlives this command.
  spawn("/bin/sh", ["-c", '. "$HOME/.config/my-t3code/config" && exec "$MY_T3CODE_ROOT/launcher/launch.sh"'], {
    detached: true,
    stdio: "ignore",
  }).unref();

  await showHUD("Opening My T3 Code");
}
