// Starts T3 Code with a private DevTools pipe and keeps `features/` injected.
// `--detach` re-runs this script in the background and returns at once.
// `--app` takes the app's executable; `launcher/launch.sh` finds it.
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, watch } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

const appIndex = process.argv.indexOf("--app");
const APP = appIndex > 0 ? process.argv[appIndex + 1] : "/Applications/T3 Code (Beta).app/Contents/MacOS/T3 Code (Beta)";
const FEATURES = join(dirname(fileURLToPath(import.meta.url)), "features");
const LOG = join(homedir(), "Library", "Logs", "my-t3code.log");

mkdirSync(dirname(LOG), { recursive: true });
const log = (line) => appendFileSync(LOG, `${new Date().toISOString()} ${line}\n`);

if (process.argv.includes("--detach")) {
  spawn(process.execPath, [fileURLToPath(import.meta.url), "--app", APP], { detached: true, stdio: "ignore" }).unref();
  process.exit(0);
}

// The pipe only reaches a process this script starts, so a running copy has to go first.
// `pgrep` misses this app's main process on macOS, so match the executable path from `ps`.
const running = execFileSync("ps", ["-axo", "comm="])
  .toString()
  .split("\n")
  .some((command) => command.trim() === APP);
if (running) {
  log("T3 Code is already running; not starting another copy");
  process.exit(1);
}

/** Every feature file, each isolated so one failure leaves the others and the app alone. */
function bundle() {
  const files = readdirSync(FEATURES).filter((name) => name.endsWith(".js")).sort();
  const parts = files.map((name) => {
    const source = readFileSync(join(FEATURES, name), "utf8");
    // `try` catches what a file throws as it runs. A file that does not parse, such as one saved
    // halfway through an edit, would stop the whole bundle from running, so it is left out.
    try {
      new Script(source, { filename: name });
    } catch (error) {
      log(`left out ${name}: ${error.message}`);
      return `console.error("[my-t3code] ${name} does not parse and was left out");`;
    }
    return `try {\n${source}\n} catch (error) { console.error("[my-t3code] ${name}", error); }`;
  });

  // The app also hosts web previews in their own pages; features belong only to the app's UI.
  return `(() => {\nif (location.protocol !== "t3code:") return;\nwindow.__myT3code?.dispose?.();\n${parts.join("\n")}\n})();`;
}

const app = spawn(APP, ["--remote-debugging-pipe"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
const toApp = app.stdio[3];
const fromApp = app.stdio[4];
log(`started T3 Code (pid ${app.pid})`);

let nextId = 0;
const pending = new Map();
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    const id = ++nextId;
    pending.set(id, resolve);
    toApp.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
  });

/** Page sessions by target id, so a feature change can reach every open window. */
const sessions = new Map();

async function injectInto(sessionId) {
  const source = bundle();
  const result = await send("Runtime.evaluate", { expression: source }, sessionId);
  if (result.result?.exceptionDetails) log(`inject failed: ${result.result.exceptionDetails.text}`);
  return source;
}

async function attach(targetInfo) {
  if (sessions.has(targetInfo.targetId)) return;
  sessions.set(targetInfo.targetId, null);

  const { result } = await send("Target.attachToTarget", { targetId: targetInfo.targetId, flatten: true });
  const sessionId = result?.sessionId;
  if (!sessionId) return log(`could not attach to ${targetInfo.url}`);
  sessions.set(targetInfo.targetId, { sessionId, scriptId: null, refreshing: Promise.resolve() });

  await send("Runtime.enable", {}, sessionId);
  await send("Page.enable", {}, sessionId);
  await refresh(targetInfo.targetId);
  log(`injected into ${targetInfo.url || "new page"}`);
}

/**
 * Re-registers the bundle for future loads and runs it in the current document. One at a time for
 * each page: two at once would each register the bundle, and the page would then run it twice.
 */
function refresh(targetId) {
  const session = sessions.get(targetId);
  if (!session) return Promise.resolve();
  session.refreshing = session.refreshing.catch(() => {}).then(() => register(session));
  return session.refreshing;
}

async function register(session) {
  if (session.scriptId) await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: session.scriptId }, session.sessionId);
  const source = await injectInto(session.sessionId);
  const added = await send(
    "Page.addScriptToEvaluateOnNewDocument",
    { source: `addEventListener("DOMContentLoaded", () => {\n${source}\n});` },
    session.sessionId,
  );
  session.scriptId = added.result?.identifier ?? null;
}

// Decoded as a stream, so a character split between two chunks stays whole.
fromApp.setEncoding("utf8");
let buffer = "";
fromApp.on("data", (chunk) => {
  buffer += chunk;
  for (let end = buffer.indexOf("\0"); end >= 0; end = buffer.indexOf("\0")) {
    const text = buffer.slice(0, end);
    buffer = buffer.slice(end + 1);
    try {
      handle(JSON.parse(text));
    } catch (error) {
      // One message that cannot be read or handled must not end the injector with the app still open.
      log(`message error: ${error}`);
    }
  }
});

function handle(message) {
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  } else if (message.method === "Target.targetCreated" && message.params.targetInfo.type === "page") {
    attach(message.params.targetInfo).catch((error) => log(`attach error: ${error}`));
  } else if (message.method === "Target.targetDestroyed") {
    sessions.delete(message.params.targetId);
  } else if (message.method === "Runtime.consoleAPICalled") {
    // Only this project's own messages; the app's console stays out of the log.
    const text = message.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ");
    if (text.startsWith("[my-t3code]")) log(`${message.params.type}: ${text}`);
  }
}

let reloadTimer;
watch(FEATURES, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    for (const targetId of sessions.keys()) refresh(targetId).catch((error) => log(`reload error: ${error}`));
    log("features reloaded");
  }, 200);
});

app.on("exit", (code, signal) => {
  log(`T3 Code exited (code ${code}, signal ${signal})`);
  process.exit(0);
});

await send("Target.setDiscoverTargets", { discover: true });
