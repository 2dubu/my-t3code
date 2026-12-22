// Starts T3 Code with a private DevTools pipe and keeps `features/` injected.
// `--detach` re-runs this script in the background and returns at once.
// `--app` takes the app's executable; `launcher/launch.sh` finds it.
import { execFile, execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, watch } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Script } from "node:vm";

const appIndex = process.argv.indexOf("--app");
const APP = appIndex > 0 ? process.argv[appIndex + 1] : "/Applications/T3 Code (Beta).app/Contents/MacOS/T3 Code (Beta)";
const FEATURES = join(dirname(fileURLToPath(import.meta.url)), "features");
const LOG = join(homedir(), "Library", "Logs", "my-t3code.log");
const DATABASE = join(process.env.T3CODE_HOME ?? join(homedir(), ".t3"), "userdata", "statev2.sqlite");
// Opened as an address so that it can be read-only; the characters an address gives meaning to are escaped.
const DATABASE_ADDRESS = `file:${DATABASE.replace(/[%?#]/g, encodeURIComponent)}?mode=ro`;
const execute = promisify(execFile);
// A command that hangs would keep every later request for the same thing waiting on it.
const run = (command, args) => execute(command, args, { timeout: 10_000 });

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
/** The last known address of each page, so only the app's own UI can make requests. */
const urls = new Map();
/** Each page session's own script context: the one the features run in, not a frame inside the page. */
const mainContexts = new Map();

/**
 * A thread id from the page's address, as the `in (...)` list of a query. Most are UUIDs, but
 * threads started by an agent or imported have ids such as `mcp:<uuid>`, and some hold `%` in the
 * id itself. The address may carry the id as it is or percent-encoded, so both readings are
 * asked for; only letters, digits, and `:_-%` pass, which keeps quotes out of the query.
 */
function threadIdsIn(threadId) {
  if (typeof threadId !== "string") throw new Error("bad thread id");
  const readings = new Set([threadId]);
  try {
    readings.add(decodeURIComponent(threadId));
  } catch {}
  const valid = [...readings].filter((id) => /^[A-Za-z0-9:_%-]{1,200}$/.test(id));
  if (valid.length === 0) throw new Error("bad thread id");
  return `(${valid.map((id) => `'${id}'`).join(", ")})`;
}

/**
 * The checkout a thread works in: its worktree, or else its project's folder. A project that holds
 * several repositories shows one of them in the diff panel; `repository` is that one's name, and
 * its folder is the answer then. Read from the app's own database, read-only; the log says so at
 * startup when that cannot be read.
 */
async function rootOf(threadId, repository) {
  const query = `select json_object('worktree', json_extract(t.payload_json, '$.worktreePath'), 'title', p.title, 'project', p.workspace_root, 'folders', json(p.tracked_folders_json)) from orchestration_v2_projection_threads t join projection_projects p on p.project_id = t.project_id where t.thread_id in ${threadIdsIn(threadId)} limit 1`;
  const { stdout } = await run("sqlite3", ["-readonly", DATABASE_ADDRESS, query]);
  if (!stdout.trim()) throw new Error("no checkout for this thread");
  const { worktree, title, project, folders } = JSON.parse(stdout);
  const root = worktree ?? project;
  if (typeof repository !== "string" || repository === "" || basename(root) === repository) return root;

  const named = (folders ?? []).filter((folder) => folder.name === repository);
  // The panel calls the thread's own folder by the project's title, which need not be its name.
  if (named.length === 0 && repository === title) return root;
  if (named.length !== 1) throw new Error(`${named.length} folders named ${repository} in this project`);
  // The project lists its folders where it lives; a worktree holds the same folders under its own root.
  const { path } = named[0];
  return worktree && path.startsWith(`${project}/`) ? join(worktree, path.slice(project.length + 1)) : path;
}

/**
 * The base the app keeps for `branch` in git config, as refs to try in order: its keys, newest
 * first, are a full ref, then a branch name, then the name an older version kept. A name is
 * compared as the remote branch where there is one, as the app does. Values the app would not
 * write, such as a tag or a revision like `main^`, and the branch itself, are left out.
 */
async function keptBases(git, branch) {
  // Every branch's keys in one call; picking this branch's in code spares escaping its name.
  const lines = await git("config", "--get-regexp", "^branch\\..*\\.(t3|gh)-merge-base(-ref)?$").catch(() => "");
  const values = new Map();
  for (const line of lines.split("\n")) {
    const space = line.indexOf(" ");
    if (space > 0) values.set(line.slice(0, space), line.slice(space + 1).trim());
  }
  const valueOf = (name) => values.get(`branch.${branch}.${name}`) ?? values.get(`branch.${branch}.${name}`.toLowerCase()) ?? "";
  const plain = /^[A-Za-z0-9._/-]+$/;
  const refs = [];
  const fullRef = valueOf("t3-merge-base-ref");
  if (plain.test(fullRef) && (fullRef.startsWith("refs/heads/") || fullRef.startsWith("refs/remotes/"))) refs.push(fullRef);
  for (const name of [valueOf("t3-merge-base"), valueOf("gh-merge-base")]) {
    if (!plain.test(name) || name === branch) continue;
    refs.push(`refs/remotes/origin/${name}`, `refs/heads/${name}`);
    // A name kept with its remote, such as `origin/main`.
    if (name.includes("/")) refs.push(`refs/remotes/${name}`);
  }
  return refs.filter((ref) => ref !== `refs/heads/${branch}` && ref !== `refs/remotes/origin/${branch}`);
}

/** Base names the diff panel showed that are no branch here, so the log says so once for each. */
const unknownBases = new Set();

/**
 * The ref of a base named as the diff panel names it, read as the app reads the name: a full ref
 * as it is, a name with a slash as a remote branch first, and any other as a local branch. Null
 * when it names no branch here. The name comes from the page, so it is only ever looked up as a
 * full ref under `refs/`, which keeps it from being read as an option or a revision.
 */
async function namedBase(git, root, name) {
  if (typeof name !== "string" || name === "" || name.length > 300) return null;
  const refs =
    name.startsWith("refs/heads/") || name.startsWith("refs/remotes/")
      ? [name]
      : name.includes("/")
        ? [`refs/remotes/${name}`, `refs/heads/${name}`]
        : [`refs/heads/${name}`];
  for (const ref of refs) {
    const exists = await git("show-ref", "--verify", "--quiet", ref).then(() => true, () => false);
    if (exists) return ref;
  }
  const key = `${root}\n${name}`;
  if (!unknownBases.has(key)) {
    unknownBases.add(key);
    log(`commit list: the diff panel compares with ${JSON.stringify(name)}, which is no branch in ${root}; using the base kept for the branch`);
  }
  return null;
}

/** The last answer for each checkout, with the branch tips and the base it was read at. */
const commitsRead = new Map();
/** As many as the app's own commit menu lists. An older commit could not be chosen there. */
const COMMITS_LISTED = 100;

/**
 * Commits on the current branch since it left its base, newest first, as the app's own commit
 * menu lists them. `shownBase` is the base the diff panel compares with, which the person can
 * change there; the app lists its commits and its files against that one, so this list does too.
 * Without it, the base is the one the app picks by itself: the one it keeps for the branch in git
 * config, the branch it was started from, or else the default branch. None while on the base
 * itself. Without a base to compare with, such as in a repository with no remote, the latest
 * commits instead. `truncated` says that there are more than are listed.
 */
async function commitsOf(root, shownBase) {
  const git = (...args) => run("git", ["-C", root, ...args]).then(({ stdout }) => stdout.trim());
  const shown = await namedBase(git, root, shownBase);
  let candidates = [shown];
  if (!shown) {
    // `--short` would print `heads/<name>` for a branch that shares its name with a tag.
    const head = await git("symbolic-ref", "--quiet", "HEAD").catch(() => "");
    const branch = head.startsWith("refs/heads/") ? head.slice("refs/heads/".length) : "";
    candidates = branch ? await keptBases(git, branch) : [];
    candidates.push("refs/remotes/origin/HEAD", "refs/remotes/origin/main", "refs/remotes/origin/master", "refs/heads/main", "refs/heads/master");
  }

  // The list is asked for again every few seconds while the panel changes; with the same tips and
  // bases it is the same list, and the git calls below are skipped.
  const tips = `${await git("rev-parse", "HEAD")} ${candidates.join(" ")} ${await git("for-each-ref", "--format=%(refname)=%(objectname)", ...candidates)}`;
  const read = commitsRead.get(root);
  if (read?.tips === tips) return read.listed;

  // A base the panel shows that shares no history with the branch has no commits to list; the
  // latest commits are only for a checkout with no base at all.
  let range = shown ? null : ["--max-count=30", "HEAD"];
  for (const base of candidates) {
    const fork = await git("merge-base", "HEAD", base).catch(() => null);
    if (!fork) continue;
    range = [`--max-count=${COMMITS_LISTED + 1}`, `${fork}..HEAD`];
    break;
  }
  const out = range ? await git("log", "--format=%H%x1f%s%x1f%an%x1f%cI", ...range) : "";
  const commits = out ? out.split("\n").map((line) => {
    const [sha, subject, author, time] = line.split("\x1f");
    return { sha, subject, author, time };
  }) : [];
  const listed = { commits: commits.slice(0, COMMITS_LISTED), truncated: commits.length > COMMITS_LISTED };
  commitsRead.set(root, { tips, listed });
  return listed;
}

/**
 * The pull requests the app has linked to a thread, each with the state the app last synced, and
 * the title and folder name of the thread's project.
 */
async function pullRequestsOf(threadId) {
  const query = `select json_object('pullRequests', json(coalesce(json_extract(t.payload_json, '$.pullRequests'), '[]')), 'title', p.title, 'root', p.workspace_root) from orchestration_v2_projection_threads t left join projection_projects p on p.project_id = t.project_id where t.thread_id in ${threadIdsIn(threadId)} limit 1`;
  const { stdout } = await run("sqlite3", ["-readonly", DATABASE_ADDRESS, query]);
  if (!stdout.trim()) return { pullRequests: [] };
  const { pullRequests, title, root } = JSON.parse(stdout);
  return { pullRequests, project: root ? { title, folder: basename(root) } : null };
}

/** Read-only answers for the features; nothing here runs what a request names. */
const REQUESTS = {
  pullRequests: ({ threadId }) => pullRequestsOf(threadId),
  root: async ({ threadId, repository }) => ({ root: await rootOf(threadId, repository) }),
  commits: async ({ threadId, repository, base }) => {
    const root = await rootOf(threadId, repository);
    return { root, ...(await commitsOf(root, base)) };
  },
};

/** Requests being answered, so the same one asked again meanwhile waits for that answer. */
const answering = new Map();

async function answer(sessionId, targetId, payload) {
  let request;
  try {
    request = JSON.parse(payload);
  } catch {
    return;
  }
  const { id, ...asked } = request;
  const key = `${sessionId} ${JSON.stringify(asked)}`;
  if (!answering.has(key)) {
    const work = (async () => {
      try {
        if (!urls.get(targetId)?.startsWith("t3code:")) throw new Error("requests come only from the app");
        // Only the names listed above; `constructor` and the like are on every object.
        const handler = Object.hasOwn(REQUESTS, request.type) ? REQUESTS[request.type] : null;
        if (!handler) throw new Error(`unknown request ${request.type}`);
        return { ok: true, value: await handler(request) };
      } catch (error) {
        return { ok: false, error: String(error.message ?? error) };
      }
    })();
    answering.set(key, work);
    work.finally(() => answering.delete(key));
  }
  const reply = await answering.get(key);
  await send("Runtime.evaluate", { expression: `window.__myT3code?.respond(${JSON.stringify(request.id)}, ${JSON.stringify(reply)})` }, sessionId);
}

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
  await send("Runtime.addBinding", { name: "__myT3codeRequest" }, sessionId);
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
    // Set here and not after attaching, which would put this address over a newer one.
    urls.set(message.params.targetInfo.targetId, message.params.targetInfo.url);
    attach(message.params.targetInfo).catch((error) => log(`attach error: ${error}`));
  } else if (message.method === "Target.targetInfoChanged") {
    urls.set(message.params.targetInfo.targetId, message.params.targetInfo.url);
  } else if (message.method === "Target.targetDestroyed") {
    mainContexts.delete(sessions.get(message.params.targetId)?.sessionId);
    sessions.delete(message.params.targetId);
    urls.delete(message.params.targetId);
  } else if (message.method === "Runtime.executionContextCreated") {
    // A page's top frame has the page's own id; frames inside it have others.
    const { id, auxData } = message.params.context;
    const targetId = [...sessions].find(([, session]) => session?.sessionId === message.sessionId)?.[0];
    if (auxData?.isDefault && auxData.frameId === targetId) mainContexts.set(message.sessionId, id);
  } else if (message.method === "Runtime.executionContextsCleared") {
    mainContexts.delete(message.sessionId);
  } else if (message.method === "Runtime.bindingCalled" && message.params.name === "__myT3codeRequest") {
    // The binding exists in every frame of the page; only the page's own script may use it.
    const main = mainContexts.get(message.sessionId);
    if (main !== undefined && message.params.executionContextId !== main) return;
    const targetId = [...sessions].find(([, session]) => session?.sessionId === message.sessionId)?.[0];
    answer(message.sessionId, targetId, message.params.payload).catch((error) => log(`request error: ${error}`));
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

/**
 * Says in the log when the app's database cannot be read. Its layout is internal, and a change
 * there, which shows as a missing table or column, turns off what reads it. Any other failure is
 * tried again first, as the database often cannot be opened for a moment while the app starts.
 */
async function checkDatabase() {
  const query = "select payload_json, project_id from orchestration_v2_projection_threads limit 0; select title, workspace_root, tracked_folders_json from projection_projects limit 0;";
  const off = "the commit list, absolute paths, and pull requests are off";
  for (let tries = 1; ; tries += 1) {
    const error = await run("sqlite3", ["-readonly", DATABASE_ADDRESS, query]).then(() => null, (failure) => failure);
    if (!error) return;
    if (/no such (table|column)/.test(error.message)) return log(`app database layout changed; ${off}: ${error.message}`);
    if (tries === 10) return log(`could not read the app database; ${off}: ${error.message}`);
    await pause(3000);
  }
}
checkDatabase();
