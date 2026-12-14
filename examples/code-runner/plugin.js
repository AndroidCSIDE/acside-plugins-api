"use strict";
const ACTION_ID = "run-main";
const RUN_TIMEOUT_MS = 120000;
const RUN_REQUEST_PATH = "data:run-request.json";
const TERMINAL_VIEW_ID = "terminal";
const SHELL_SCRIPT = /\.sh$/i;
const MAIN_FUNCTION_PATTERNS = [
    /^\s*function\s+main(?:\s*\(\s*\))?\s*(?:\{.*)?$/,
    /^\s*main\s*\(\s*\)\s*(?:\{.*)?$/,
];
const RETRY_DELAY_MS = 250;
const MAX_RETRIES = 240;
const timerApi = globalThis;
let handle = null;
let initialized = false;
let retryTimer = null;
let retryCount = 0;
let refreshQueue = Promise.resolve();
let mainPath = null;
let mainLine = null;
function isShellScript(path) {
    return typeof path === "string" && SHELL_SCRIPT.test(path);
}
function findMainLine(content) {
    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];
        if (MAIN_FUNCTION_PATTERNS.some(pattern => pattern.test(line))) {
            return index;
        }
    }
    return null;
}
function directoryOf(path) {
    const normalized = path.replace(/\\/g, "/");
    const index = normalized.lastIndexOf("/");
    return index > 0 ? normalized.slice(0, index) : ".";
}
async function ensureHandle(api) {
    if (handle)
        return handle;
    handle = await api.editor.createGutterAction({
        id: ACTION_ID,
        title: "Run main",
        iconPath: "icons/run.xml",
        onClick: context => runMain(api, context),
    });
    return handle;
}
function clearRetry() {
    if (retryTimer !== null) {
        timerApi.clearTimeout?.(retryTimer);
        retryTimer = null;
    }
}
function resetRetry() {
    clearRetry();
    retryCount = 0;
}
function scheduleRetry(api) {
    if (retryTimer !== null || retryCount >= MAX_RETRIES)
        return;
    if (typeof timerApi.setTimeout !== "function")
        return;
    retryCount += 1;
    retryTimer = timerApi.setTimeout(() => {
        retryTimer = null;
        void queueRefresh(api);
    }, RETRY_DELAY_MS);
}
async function refresh(api, snapshot) {
    const path = snapshot && Object.prototype.hasOwnProperty.call(snapshot, "path")
        ? snapshot.path ?? null
        : (await api.editor.getActiveFile())?.path ?? null;
    if (snapshot && Object.prototype.hasOwnProperty.call(snapshot, "path")) {
        // The event may have been queued before a fast file switch. Never apply a stale snapshot to
        // the new active editor; refresh that editor instead.
        const currentFile = await api.editor.getActiveFile();
        if (!currentFile || currentFile.path !== path) {
            queueRefresh(api);
            return;
        }
    }
    if (path === null) {
        // The editor screen may still be restoring its open files. Keep retrying until the active
        // file signal is published or the user switches away after restore.
        scheduleRetry(api);
        return;
    }
    if (!isShellScript(path)) {
        // Do not unbind here: setLine only affects the active editor, which is not this shell file.
        resetRetry();
        return;
    }
    let content;
    if (snapshot && typeof snapshot.content === "string") {
        content = snapshot.content;
    }
    else {
        if (!(await api.editor.isAvailable())) {
            // The active file exists but its editor view is not mounted yet (restore/close-open race).
            scheduleRetry(api);
            return;
        }
        content = await api.editor.getText();
    }
    const line = findMainLine(content);
    mainPath = line === null ? null : path;
    mainLine = line;
    if (line === null && handle === null) {
        resetRetry();
        return;
    }
    const action = await ensureHandle(api);
    // Always ask the host to bind. The host verifies the editor's real binding, so this also heals
    // cases where sora dropped/shifted an icon without the plugin seeing the matching text event.
    const result = await action.setLine(line);
    if (line !== null && !result.bound) {
        // The active editor is not ready yet (common while restoring open files). Retry briefly.
        scheduleRetry(api);
        return;
    }
    resetRetry();
}
function reportRefreshError(error) {
    const maybeConsole = globalThis.console;
    if (maybeConsole && typeof maybeConsole.error === "function") {
        maybeConsole.error("[code-runner] refresh failed", error);
    }
}
function queueRefresh(api, snapshot) {
    refreshQueue = refreshQueue
        .then(() => refresh(api, snapshot))
        .catch(error => {
        reportRefreshError(error);
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("Unknown gutter action")) {
            // The host dropped the action (for example during a plugin reload). Recreate it.
            handle = null;
        }
        scheduleRetry(api);
    });
    return refreshQueue;
}
async function runMain(api, context) {
    let path = isShellScript(context.path) ? context.path : null;
    if (!path) {
        const activeFile = await api.editor.getActiveFile();
        path = activeFile && isShellScript(activeFile.path) ? activeFile.path : null;
    }
    if (!path) {
        await api.ui.showDialog("Code Runner", "Open a shell script (.sh) to run it.");
        return;
    }
    let shell = "bash";
    try {
        const bash = await api.terminal.resolve("bash");
        if (!bash.available) {
            const sh = await api.terminal.resolve("sh");
            if (!sh.available) {
                await api.ui.showDialog("Code Runner", "Neither bash nor sh is available in the ACS environment.");
                return;
            }
            shell = "sh";
        }
    }
    catch (error) {
        await api.ui.showDialog("Code Runner", `Could not resolve a shell:\n\n${String(error)}`);
        return;
    }
    try {
        // The icon belongs on main(), where it runs the whole script. If the host ever reports a
        // click on another line, run that line instead of silently executing the entire file.
        const lineText = context.lineText.trim();
        const runsMainIcon = path === mainPath && context.line === mainLine;
        const args = runsMainIcon || lineText.length === 0 ? [path] : ["-c", context.lineText];
        // The terminal window reads this request, spawns the process and streams the output live.
        await api.fs.writeFile(RUN_REQUEST_PATH, JSON.stringify({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            createdAt: Date.now(),
            executable: shell,
            args,
            cwd: directoryOf(path),
            timeoutMs: RUN_TIMEOUT_MS,
        }));
        await api.ui.openView(TERMINAL_VIEW_ID);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await api.ui.showDialog("Code Runner", `Could not open the terminal window:\n\n${message}`);
    }
}
acsPlugin = {
    actions: {
        activate: async (_arguments, api) => {
            if (!initialized) {
                initialized = true;
                api.editor.onDidChangeActiveFile(event => {
                    // Rebind on every active-file change. The same path can get a new editor after a
                    // close/reopen, and the old editor's gutter bindings do not carry over.
                    resetRetry();
                    queueRefresh(api, { path: event.path });
                });
                api.editor.onDidChangeText(event => {
                    resetRetry();
                    queueRefresh(api, { path: event.path, content: event.content });
                });
            }
            await queueRefresh(api);
        },
    },
};
