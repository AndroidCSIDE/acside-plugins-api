# Plugin API reference

The plugin runtime exposes the global `acs` object to action scripts and HTML editor views. The canonical declarations are in [`packages/plugin-api/index.d.ts`](../packages/plugin-api/index.d.ts). The root [`acs-plugin-api.d.ts`](../acs-plugin-api.d.ts) forwards to that file for in-repository projects. Host calls are asynchronous and return promises. A rejected promise means the host could not complete the request.

## Action handler and context

Each action function has this shape:

```ts
type AcsPluginAction = (
  arguments_: unknown,
  api: AcsPluginApi,
  context: AcsPluginActionContext,
) => unknown | Promise<unknown>;
```

The first value is the action's `pluginConfig.arguments` array, or an empty array when omitted. `api` is the same API as the global `acs`. `context` contains `pluginId`, `actionId`, `pluginDir`, and `pluginDataDir`.

`pluginDir` is the absolute install directory for the running plugin. `pluginDataDir` is a separate persistent directory that survives plugin updates and is deleted when the plugin is uninstalled. Do not hardcode either path. Read them from the action context or call `acs.plugin.getInfo()`.

## Editor API

Available as `acs.editor` in action scripts and editor views.

| Method | Result | Purpose |
|---|---|---|
| `isAvailable()` | `Promise<boolean>` | Whether an editor is currently visible and ready. |
| `getText()` | `Promise<string>` | Read the current editor document. |
| `setText(text)` | `Promise<void>` | Replace the document contents. |
| `getCurrentLine()` | `Promise<number>` | Read the current caret line. |
| `getCurrentColumn()` | `Promise<number>` | Read the current caret column. |
| `hasSelection()` | `Promise<boolean>` | Check whether text is selected. |
| `getSelectedText()` | `Promise<string \| null>` | Read selected text, or `null` when there is no selection. |
| `setCursor(line, column)` | `Promise<void>` | Move the caret. |
| `selectAll()` | `Promise<void>` | Select the document contents. |
| `insertText(text)` | `Promise<void>` | Insert text at the current selection/caret. |
| `deleteSelection()` | `Promise<void>` | Delete the current selection. |
| `formatDocument()` | `Promise<{ formatted: boolean }>` | Run the editor Format action. Uses a registered plugin formatter first, then the language server. |
| `applyEdits(edits, path?)` | `Promise<{ applied: boolean }>` | Apply LSP-style text edits to the active document or a specific file. |
| `applyWorkspaceEdit(edit, label?)` | `Promise<{ applied: boolean }>` | Apply multi-file text edits and optional create/rename/delete operations. |
| `createGutterAction(options)` | `Promise<AcsGutterActionHandle>` | Create an action with an icon in the line-number gutter. |
| `getGutterActions()` | `Promise<AcsGutterActionInfo[]>` | List this plugin's gutter actions on the active editor. |
| `getActiveFile()` | `Promise<AcsEditorFileInfo \| null>` | Read the active file path, name, and unsaved state. |
| `openFile(path)` | `Promise<{ requested: boolean }>` | Ask the editor screen to open a path. Opening is asynchronous. |
| `onDidChangeActiveFile(callback)` | `() => void` | Subscribe to active-file changes. Returns an unsubscribe function. |
| `onDidChangeText(callback)` | `() => void` | Subscribe to document text changes. Returns an unsubscribe function. |

`AcsEditorFileInfo` contains `path`, `name`, and `hasUnsavedChanges`. `getActiveFile()` returns `null` when no file is open. `openFile()` returns `{ requested: true }` only when a mounted editor screen accepted the request. The file may still fail to open or show a warning.

`applyEdits()` takes `AcsTextEdit[]` with zero-based line and character ranges. It applies active-document edits as one undoable change and preserves the caret where possible. If `path` points to another file, the host writes the result to disk under the same approval rules as `acs.fs.writeFile()`.

`applyWorkspaceEdit()` accepts `{ changes, fileOperations }`. The `changes` map uses absolute paths or `file://` URIs. `fileOperations` can contain `create`, `rename`, and `delete` entries. The host validates each file before applying the edits. It replaces the active document once, so its edits stay in one undo step.

`onDidChangeActiveFile` receives `{ path: string | null }`. `onDidChangeText` receives `{ path: string, content: string }`, where `content` is the complete current document text. Text events can be frequent, so debounce work that performs disk I/O or expensive parsing. Both subscriptions are per plugin and stop when the plugin is deactivated. Retain and call the returned function to unsubscribe earlier.

```ts
const selection = await acs.editor.getSelectedText();
if (selection !== null) {
  await acs.editor.deleteSelection();
  await acs.editor.insertText(`**${selection}**`);
}

const active = await acs.editor.getActiveFile();
if (active) console.log(`Editing ${active.path}${active.hasUnsavedChanges ? " (unsaved)" : ""}`);

const unsubscribe = acs.editor.onDidChangeText(({ path, content }) => {
  console.log(`${path}: ${content.length} characters`);
});
// Later:
unsubscribe();
```

### Gutter actions

`createGutterAction()` adds an action icon to the editor's line-number gutter. The icon is drawn
from `iconPath` (a self-contained Android XML drawable inside the plugin folder) or `iconName`
(one of the built-in action icon names). If neither resolves, the default extension icon is used.
Line numbers are zero-based and follow the same convention as `setCursor()` and text edits.

When `line` is supplied and an editor is open, the icon is bound immediately. Otherwise, keep the
returned handle and call `setLine(line)` later. Pass `null` to hide the icon. The editor shifts
bindings automatically when lines are inserted or deleted. Only one gutter action can be bound to
a line, so binding a different action to an occupied line rejects the promise. Dispose the handle
when the action is no longer needed.

Clicking the icon calls `onClick` with the action id, line, column, active file path, and line
text. The callback runs in the plugin isolate, so it can use the normal `acs` API.

```ts
const marker = await acs.editor.createGutterAction({
  id: "sample-plugin.todo-marker",
  title: "TODO marker",
  iconName: "Warning",
  line: 4,
  onClick: async ({ line, path, lineText }) => {
    await acs.ui.showDialog(
      "TODO marker",
      `${path ?? "Untitled"}:${line + 1}\n${lineText}`,
    );
  },
});

// Move the icon to another line:
await marker.setLine(10);

// Remove the action and its icon:
await marker.dispose();
```

`getGutterActions()` returns `{ id, title, line }` entries for the active editor, where `line` is
`null` when the action is not bound there. Gutter actions are removed when the plugin is
deactivated, reloaded, or uninstalled.

See the [Code Runner sample](../examples/code-runner/README.md) for a complete example that keeps a Run
icon on shell-script `main` functions and executes the script with the terminal API.

## Project API

`acs.project.getInfo()` returns a read-only snapshot of the active editor workspace.

| Property | Type | Meaning |
|---|---|---|
| `isOpen` | `boolean` | Whether a project workspace is open. |
| `name` | `string \| null` | Detected project root directory name. |
| `path` | `string \| null` | Canonical absolute path to the detected project root. |
| `workspacePath` | `string \| null` | Canonical ACS workspace path used by the editor. |
| `gradlePath` | `string \| null` | Workspace path when a Gradle build is detected. Otherwise `null`. |
| `rootUri` | `string \| null` | URI for the detected project root. |
| `type` | `"flutter" \| "android" \| "gradle" \| "plain" \| "unknown"` | Detected project kind. |
| `isFlutterProject` | `boolean` | Whether the project was detected as Flutter. |
| `isAndroidProject` | `boolean` | Whether an Android project was detected. |
| `isGradleProject` | `boolean` | Whether Gradle build files were detected. |
| `hasGitRepository` | `boolean` | Whether a `.git` entry was found at the project root. |
| `hasGradleWrapper` | `boolean` | Whether a Gradle wrapper script was found. |
| `hasGradleBuild` | `boolean` | Whether a supported Gradle settings/build file was found. |
| `hasPubspec` | `boolean` | Whether `pubspec.yaml` was found at the project root. |
| `hasAndroidManifest` | `boolean` | Whether an Android manifest was found under the project root. |

When no project is open, `isOpen` is false, path/name fields are `null`, capability flags are false, and `type` is `"unknown"`. Detection is based on workspace files, so check capability flags when a plugin requires a specific build file.

```ts
const project = await acs.project.getInfo();
if (project.isOpen) {
  console.log(`Project: ${project.name}`);
  console.log(`Path: ${project.path}`);
  if (project.isFlutterProject) console.log("Flutter workspace detected");
}
```

## Plugin API

`acs.plugin.getInfo()` returns the running plugin's identity and directories.

| Property | Type | Meaning |
|---|---|---|
| `id` | `string` | Stable plugin ID from `plugin.json`. |
| `version` | `string` | Manifest version. |
| `path` | `string` | Canonical absolute install directory. Replaced when the plugin updates. |
| `dataPath` | `string` | Canonical absolute persistent data directory. Survives updates. Deleted on uninstall. |

```ts
const plugin = await acs.plugin.getInfo();
console.log(plugin.path, plugin.dataPath);
await acs.fs.writeFile("data:cache.json", "{}");
```

Prefer `plugin.path` and `plugin.dataPath` over hardcoded paths. The install directory name can change when the plugin is reinstalled, and app-private storage paths differ between installs. With `acs.fs`, use the `plugin:` and `data:` prefixes. `plugin.dataPath` is convenient for terminal working directories and executable paths.

## Network access

### Action scripts

Action scripts are plain JavaScript. They can be emitted by TypeScript, Babel, SWC, or any other compiler or bundler that produces a script defining `acsPlugin.actions`. Action scripts run in an embedded isolate, not in a browser. The isolate does not provide `fetch`, `XMLHttpRequest`, `WebSocket`, or `EventSource`.

To access the network, use `acs.terminal.run()` or `acs.terminal.spawn()` to launch a command-line tool such as `curl`, `wget`, or an MCP server. The approval dialog shows the command. The plugin host does not filter network traffic from that process.

### HTML editor views

Any web framework or build tool that outputs static client-side HTML/CSS/JavaScript can be used, including React, Preact, Vue, Svelte, SolidJS, Angular, Lit, Alpine.js, Tailwind CSS, Sass, and PostCSS. SSR-only output is not usable. HTML editor views run in the Android System WebView and inherit the app's `INTERNET` permission. In a view, the standard browser networking APIs are available, including `fetch`, `XMLHttpRequest`, `WebSocket`, and `EventSource`. The page origin is `https://appassets.androidplatform.net`.

Cross-origin HTTP requests follow normal WebView CORS rules. A remote server must allow the `https://appassets.androidplatform.net` origin (or `*`) with the appropriate `Access-Control-Allow-*` headers. It must also answer CORS preflight requests.

ACS does not provide a CORS proxy or a host allowlist. You cannot disable CORS for a view. A server may validate the `Origin` header in a WebSocket handshake. `EventSource` follows the same CORS rules as `fetch`.

Local `file://` access is disabled, mixed HTTP/HTTPS content is blocked, and plugin pages should use HTTPS for remote services. Cookies and third-party cookies are enabled for the WebView. There is no `permissions.network` manifest field. An HTML view has the same network access as the app. Treat view code and any secrets embedded in it as trusted plugin code.

## UI API

`acs.ui.openView(viewId)` opens a dialog view declared by the calling plugin under `contributes.views.editorDialog`. It rejects if that plugin has no dialog contribution with the requested id. If the same view is already open, it resolves with `{ opened: false }`. Otherwise, it opens that view and resolves with `{ opened: true }`.

```ts
const { opened } = await acs.ui.openView("terminal");
```

`acs.ui` provides host dialogs and IDE theme information. Titles are limited to 120 characters and messages to 2,000 characters. Plugin overlays share a limit of three visible dialogs. Dismiss an existing dialog before opening another. Use an HTML editor view for fully custom layouts.

| Method | Result | Purpose |
|---|---|---|
| `getTheme()` | `Promise<AcsPluginTheme>` | Read the IDE theme preference, the resolved color scheme, and the current color tokens. |
| `onDidChangeTheme(listener)` | `() => void` | Subscribe to theme changes. The listener runs once with the current theme, then again on each change. |
| `openView(viewId)` | `Promise<{ opened: boolean }>` | Open one of this plugin's declared `editorDialog` views. |
| `showDialog(title, message)` | `Promise<{ shown: boolean }>` | Show an informational dialog and resolve once it is displayed. |
| `showConfirm(title, message)` | `Promise<{ confirmed: boolean }>` | Ask the user to confirm or cancel. |
| `showInputBox(options?)` | `Promise<{ value: string \| null }>` | Prompt for one line of text. `value` is `null` when cancelled. |
| `showQuickPick(items, options?)` | `Promise<{ value: string \| null }>` | Choose one string from a list. `value` is `null` when cancelled. |

`AcsPluginTheme` contains `mode`, `colorScheme`, and `colors`. `mode` is the user's preference (`light`, `dark`, or `system`). `colorScheme` is the resolved scheme (`light` or `dark`) after the preference, the active look, and the device setting are applied. `colors` contains the Material 3 color tokens currently applied by the IDE, so plugin UI can match the IDE instead of choosing its own palette.

The color tokens are `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer`, `inversePrimary`, `secondary`, `onSecondary`, `secondaryContainer`, `onSecondaryContainer`, `tertiary`, `onTertiary`, `tertiaryContainer`, `onTertiaryContainer`, `error`, `onError`, `errorContainer`, `onErrorContainer`, `background`, `backgroundColor`, `onBackground`, `surface`, `onSurface`, `surfaceVariant`, `onSurfaceVariant`, `surfaceTint`, `inverseSurface`, `inverseOnSurface`, `outline`, `outlineVariant`, `scrim`, `surfaceBright`, `surfaceDim`, `surfaceContainer`, `surfaceContainerLow`, `surfaceContainerLowest`, `surfaceContainerHigh`, `surfaceContainerHighest`, `primaryFixed`, `primaryFixedDim`, `onPrimaryFixed`, `onPrimaryFixedVariant`, `secondaryFixed`, `secondaryFixedDim`, `onSecondaryFixed`, `onSecondaryFixedVariant`, `tertiaryFixed`, `tertiaryFixedDim`, `onTertiaryFixed`, and `onTertiaryFixedVariant`. `backgroundColor` is an alias for `background`. Each value is a CSS color string in `#RRGGBB` or `#RRGGBBAA` form.

`onDidChangeTheme` returns an unsubscribe function. It invokes the listener immediately with the current theme, so a view can apply the initial colors and then keep them in sync without a separate `getTheme()` call. It also runs again when the color tokens change without a light or dark scheme change, such as after switching between the Material, Eclipse, Darcula, custom, or dynamic looks.

Before the view's styles run, ACS sets `data-theme` and `data-acs-theme` on the root `<html>` element to the resolved `light` or `dark` scheme, sets `color-scheme` on that element, and exposes `window.acsInitialTheme` with `{ mode, colorScheme, colors }`. Use those values for first-paint styling so the view does not briefly show the wrong scheme while the bridge is starting.

`showInputBox` accepts `title`, `message`, `placeholder`, `value`, and `password`. `showQuickPick` accepts a `title` and up to 100 non-empty items. The promise remains pending until the user acts or the dialog is dismissed.

```ts
const applyTheme = (theme: AcsPluginTheme) => {
  const root = document.documentElement;
  root.dataset.theme = theme.colorScheme;
  root.style.colorScheme = theme.colorScheme;
  root.style.setProperty("--acs-background", theme.colors.background);
  root.style.setProperty("--acs-primary", theme.colors.primary);
  root.style.setProperty("--acs-on-primary", theme.colors.onPrimary);
  document.body.style.background = theme.colors.background;
  document.body.style.color = theme.colors.onBackground;
};

// Runs immediately with the current theme, then again on changes.
const disposeTheme = acs.ui.onDidChangeTheme(applyTheme);

// Later, when the view is disposed:
disposeTheme();

// Read the current theme once without subscribing:
const currentTheme = await acs.ui.getTheme();
```

```ts
// Declare a dialog view with id "terminal" in plugin.json first.
const { opened } = await acs.ui.openView("terminal");

await acs.ui.showDialog("Build complete", "Your operation finished successfully.");

const { confirmed } = await acs.ui.showConfirm("Delete file", "Remove notes.txt?");
if (confirmed) {
  const { value } = await acs.ui.showInputBox({
    title: "Branch name",
    placeholder: "feature/my-change",
    value: "feature/",
  });
  if (value) console.log(`Creating ${value}`);
}

const { value: target } = await acs.ui.showQuickPick(["debug", "release"], {
  title: "Build variant",
});
```

## Gradle API

`acs.gradle` exposes the active editor's Gradle session. It is only available while a Gradle project is open. `getInfo()`, `getClasspath()`, and `runTask()` resolve to `null` or reject otherwise.

| Method | Result | Purpose |
|---|---|---|
| `getInfo()` | `Promise<AcsGradleInfo \| null>` | Gradle version, wrapper status, JVM, and sync state. |
| `getProjects()` | `Promise<readonly AcsGradleProject[]>` | Root project and subprojects. |
| `getClasspath(options?)` | `Promise<AcsGradleClasspath \| null>` | Resolved classpath entries with sources/javadoc paths. |
| `getTasks(options?)` | `Promise<readonly AcsGradleTask[]>` | Available tasks, optionally filtered by project path. |
| `runTask(request)` | `Promise<AcsGradleRunHandle>` | Runs tasks through the Gradle session after the `terminal.run()` approval flow. |
| `sync()` | `Promise<{ success: boolean }>` | Re-syncs the Gradle model. |
| `onDidChangeModel(callback)` | `() => void` | Subscribe to successful model syncs. Returns an unsubscribe function. |

`getClasspath()` accepts `projectPath`, `configuration`, and `sourceSet`. It returns the compile classpath already resolved for the module. The result can include adjacent `-sources.jar` and `-javadoc.jar` files.

If you omit `projectPath`, ACS chooses `:app` when present. Otherwise, it chooses the first Android module with classpath entries, then any module with entries. An explicit path is authoritative. An unknown path returns an empty list.

`getTasks()` currently returns task paths from the editor's task inventory. `group` and `description` are `null` because that inventory does not retain task metadata yet, so a `group` filter is a no-op. The `projectPath` filter is applied to task paths.

`runTask()` accepts `tasks`, optional `args`, `projectPath`, and `env`. The returned handle exposes `onOutput`, `onProgress`, `onFinish`, and `cancel()`. `env` is validated as part of the approval request. The current tooling session inherits the editor's Gradle environment.

```ts
const handle = await acs.gradle.runTask({
  tasks: [":app:assembleDebug"],
  args: ["--stacktrace"],
});
handle.onOutput((line, stream) => console.log(stream, line));
handle.onProgress(({ message }) => console.log(message));
handle.onFinish(result => console.log(result.success, result.durationMs));
```

## Language server API

Language server methods are available through `acs.lsp` while the editor is active.

### `registerServer(contribution)`

Registers and starts a standard input/output language server. It resolves to `{ registered: true }` when registration is accepted. It can reject if there is no active editor, the language is already in use, the command cannot be resolved, or the contribution is invalid.

```ts
await acs.lsp.registerServer({
  languageId: "typescript",
  extensions: ["ts", "tsx"],
  command: "typescript-language-server",
  args: ["--stdio"],
  initializationOptions: {},
});
```

Contribution properties:

- `languageId`: language identifier used by ACS.
- `extensions`: file extensions assigned to this server, written without a leading dot.
- `command`: executable name or path. A bare name is resolved from the managed app environment's `bin` and `libexec` directories, then from the plugin install and data directories. A relative path is resolved from the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded to absolute paths. Shell interpreters such as `sh`, `bash`, and `env` are rejected.
- `args`: optional command-line arguments. Defaults to an empty list. Use the server's own syntax, for example `["--communication", "stdio"]` for EmmyLua. `--stdio` is not an EmmyLua option.
- `environment`: optional environment variables for the server process.
- `initializationOptions`: optional JSON-compatible options passed during language-server initialization.
- `settings`: optional JSON-compatible settings. They are returned for `workspace/configuration` requests and can be changed later with `updateSettings()`.

The executable must be readable and executable. To mark a packaged file executable, list it in `executables` or call `acs.fs.setExecutable()` for a file in `plugin:` or `data:`.

Server scripts run through the installed Node.js executable. If available, ACS supplies the global TypeScript `tsserver.js` as a fallback during language-server initialization. Successful registration starts the server and synchronizes matching files that are already open.

```ts
const { path } = await acs.plugin.getInfo();
await acs.lsp.registerServer({
  languageId: "lua",
  extensions: ["lua"],
  command: `${path}/bin/emmylua_ls`,
  args: ["--communication", "stdio"],
});
```

### `unregisterServer(languageId)`

Unregisters the calling plugin's server for that language. The result is `{ unregistered: true }` if one was removed and `{ unregistered: false }` if this plugin had no registered server for the language. It does not stop a server owned by another plugin or a built-in language integration.

### `isServerRunning(languageId)`

Resolves to `true` if the active editor's language-server registry reports the server as running. Otherwise it resolves to `false`.

### `restartServer(languageId)`

Stops and restarts the calling plugin's server. Resolves to `{ restarted: true }` when the server started again and `{ restarted: false }` when this plugin has no server for the language or the restart failed.

### `executeCommand(languageId, command, args?)`

Sends `workspace/executeCommand` to the calling plugin's server and resolves with the server's result. The server must be running.

### `updateSettings(languageId, settings)`

Stores new settings and sends `workspace/didChangeConfiguration`. Later `workspace/configuration` requests read the same values, including dotted sections.

### `onDidChangeServerState(callback)`

Registers a callback for server lifecycle changes and returns an unsubscribe function. The callback receives `{ languageId, state }`, where `state` is `starting`, `running`, `stopped`, or `error`.

```ts
const unsubscribe = acs.lsp.onDidChangeServerState(({ languageId, state }) => {
  console.log(languageId, state);
});
```

## Formatter API

`acs.format` connects an external formatter to the editor's Format action. The editor uses the formatter for whole-document formatting. If no plugin formatter is registered, it falls back to the language server.

### `registerFormatter(contribution)`

```ts
await acs.format.registerFormatter({
  languageId: "shellscript",
  extensions: ["sh", "bash"],
  command: "shfmt",
  args: ["-"],
});
```

The command is resolved with the same rules as `lsp.registerServer`: a bare name is checked in the managed app environment's `bin` and `libexec` directories, then in the plugin install and data directories. A relative path is resolved from the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded. Shell interpreters such as `sh`, `bash`, and `env` are rejected.

The host writes the document to the formatter's stdin and reads the result from stdout. The first run uses the same approval dialog as `terminal.run()`. You can allow the command for one run, the session, or future runs.

Approval matches the resolved executable, arguments, working directory, and a hash of the environment values. A non-zero exit code rejects the Format action with the formatter's stderr text.

`rangeArgs` is reserved for range formatting. `unregisterFormatter(languageId)` removes the formatter owned by the calling plugin and resolves to `{ unregistered: true }` when one was removed.

## File tree API

The API selects themes contributed by enabled plugins in `plugin.json`. Use the theme `id` returned by `getIconThemes()` when selecting one.

| Method | Result | Purpose |
|---|---|---|
| `getIconThemes()` | `{ themes: AcsFileIconThemeInfo[] }` | List available contributed themes. |
| `getIconTheme()` | `{ themeId: string \| null }` | Read the selected theme. `null` means built-in icons. |
| `setIconTheme(themeId)` | `{ selected: boolean }` | Select a contributed theme. Pass `null` to restore built-in icons. |

```ts
const { themes } = await acs.fileTree.getIconThemes();
const theme = themes.find((item) => item.pluginId === "my-plugin");
if (theme) {
  const result = await acs.fileTree.setIconTheme(theme.id);
  if (!result.selected) console.error("The icon theme could not be selected.");
}
```

`AcsFileIconThemeInfo` contains `id`, `name`, and `pluginId`. Theme asset paths are documented in the [manifest reference](manifest-reference.md#file-icon-themes).

## Project template API

Project templates are declared in `templates.json` and run through the JavaScript runtime. The template function receives an options object and the normal plugin API:

```ts
acsPlugin = {
  actions: {
    createProject: async (options: AcsProjectTemplateOptions, api) => {
      await api.templates.writeFile("README.md", `# ${options.projectName}\n`);

      const structure = await api.templates.createStandardStructure(options.packageId);
      await api.templates.writeFile(
        structure.manifestFile,
        `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="${options.packageId}" />`,
      );
    },
  },
};
```

`AcsProjectTemplateOptions` contains `displayName`, `templateType`, `projectName`, `packageId`, `minSdk`, `useKts`, `saveLocation`, `projectDir`, `languageType`, and `customFields`. `projectDir` is the new project directory. `customFields` contains the values from the template's `wizard.fields`; boolean fields use the strings `"true"` and `"false"`.

A template can define its own options page with the `wizard` object in `templates.json`. When `wizard` is present, the built-in Android fields are hidden unless `showPackageName`, `showLanguage`, `showMinSdk`, or `showUseKts` is explicitly enabled. The template can therefore ask for exactly the options its project type needs and ignore `packageId`, `minSdk`, and the other Android-specific values. See the [manifest reference](manifest-reference.md#project-templates) for the field format.

| Method | Result | Purpose |
|---|---|---|
| `templates.writeFile(path, content)` | `{ path, success }` | Write a UTF-8 text file. Missing parent directories are created. |
| `templates.mkdirs(path)` | `{ path, success }` | Create a directory chain. |
| `templates.createStandardStructure(packageId)` | `AcsTemplateProjectStructure` | Create the standard Android source and resource directories. This is optional and only useful for Android projects. |

Paths are relative to the new project directory, or absolute paths inside it. The host rejects paths outside the project. The template API is available only while the host is creating a project from a template. Use `writeFile()` and `mkdirs()` for non-Android project layouts. See the [manifest reference](manifest-reference.md#project-templates) for the `templates.json` format.

## Terminal API

`acs.terminal.run(request)` submits a command to the ACS host. ACS validates the request, resolves the exact executable and working directory, and shows an approval dialog before the process starts. The command runs only after the user allows it. **Deny** and cancellation reject the promise and start nothing.

Arguments are passed directly to the executable. ACS does not run the request through a shell and does not expand environment variables, glob patterns, or redirections. A command that uses a shell or a script is still sent through the approval dialog with its exact arguments.

### Check an executable

`acs.terminal.resolve(name)` resolves an executable without starting a process and without showing an approval dialog. It returns `{ available, path }`.

```ts
const wget = await acs.terminal.resolve("wget");
if (!wget.available) {
  // Request the install through acs.terminal.run.
}
```

A bare name is checked in the ACS environment `PATH` and then in the plugin install and data directories. A relative path is resolved from the working directory and then from the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded to absolute paths.

### Request

| Property | Type | Meaning |
|---|---|---|
| `executable` | `string` | Executable name or path. A bare name is resolved from the ACS environment `PATH` and then from the plugin directories. A relative path is resolved from the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded. |
| `args` | `string[]` optional | Arguments passed directly to the executable. Defaults to an empty array. |
| `cwd` | `string` optional | Working directory. Relative paths resolve against the active project root, or the ACS home directory when no project is open. `plugin:` and `data:` prefixes select the plugin install and persistent data directories. The directory must already exist. |
| `timeoutMs` | `number` optional | Maximum run time in milliseconds. When omitted, the command has no timeout. Ignored by `spawn()`. |
| `env` | `Record<string, string>` optional | Extra environment variables for the child process. Keys must be valid POSIX names. Values are masked in the approval dialog and are part of the exact-command match. `LD_PRELOAD`, `LD_LIBRARY_PATH`, and the equivalent `DYLD_*` variables are rejected. |

```ts
const plugin = await acs.plugin.getInfo();
await acs.terminal.run({
  executable: `${plugin.path}/bin/tool`,
  args: ["--version"],
  cwd: plugin.path,
});
```

The approval rule matches the resolved absolute executable path, the exact argument list, the canonical working directory, and a SHA-256 fingerprint of the environment. Reinstalling a plugin into a different directory therefore does not silently reuse an old rule.

### Result

| Property | Type | Meaning |
|---|---|---|
| `exitCode` | `number \| null` | Process exit code, or `null` when the command timed out. |
| `stdout` | `string` | Standard output captured from the process. |
| `stderr` | `string` | Standard error captured from the process. |
| `timedOut` | `boolean` | Whether the command exceeded `timeoutMs` and was stopped. |
| `truncated` | `boolean` | Whether stdout or stderr could not be fully drained before the command completed. |
| `durationMs` | `number` | Elapsed run time in milliseconds. |

A non-zero exit code resolves normally so the plugin can inspect the result. The promise rejects with an `Error` when the request is invalid, the executable or working directory cannot be resolved, the command is denied, or the command is cancelled.

### Spawn a long-lived process

`acs.terminal.spawn(request)` uses the same validation and approval dialog as `run()`, then keeps the process alive with an open stdin. The returned handle supports:

| Method | Meaning |
|---|---|
| `write(data)` | Writes UTF-8 text to stdin. |
| `closeStdin()` | Closes stdin. |
| `onStdout(callback)` | Registers a callback for stdout chunks and returns an unsubscribe function. |
| `onStderr(callback)` | Registers a callback for stderr chunks and returns an unsubscribe function. |
| `onExit(callback)` | Registers a callback for process exit and returns an unsubscribe function. The exit code is `null` when unavailable. |
| `kill()` | Stops the process. |

`timeoutMs` is ignored for spawned processes.

Stdout and stderr callbacks receive chunks, not lines. A chunk may contain part of a line, several lines, or an incomplete UTF-8 sequence. ACS decodes UTF-8 before calling your handler, so each delivered string is valid Unicode. For line-based protocols such as JSON-RPC, buffer the chunks and split on `\n`.

ACS does not provide backpressure or flow control. Fast output can build up in the WebView or isolate. There is no output size limit for `run()` or `spawn()`. Before you register a callback, ACS queues up to 256 events per process. It drops older events when the queue is full.

Disabling, reloading, or unloading a plugin cancels its pending approvals and stops its `run()` and `spawn()` processes. Uninstalling it also removes saved terminal approval rules. ACS runs the same cleanup when the plugin runtime closes.

Android can kill the app without running cleanup. Process termination is best effort in that case. A process does not reattach after a plugin view reload. The WebView bridge is recreated, and the old handle is lost. Use `acs.terminal.list()` to find running processes. Start a new process or call `acs.terminal.kill(processId)` to stop an orphaned one.

### List running processes

`acs.terminal.list()` returns the processes that the calling plugin still owns. It includes long-lived `spawn()` processes and any `run()` command that is still executing. The result never includes another plugin's processes, and it does not expose environment values.

```ts
for (const process of await acs.terminal.list()) {
  console.log(process.processId, process.executable, process.spawned);
}
await acs.terminal.kill(processId);
```

```ts
const process = await acs.terminal.spawn({
  executable: "cat",
  cwd: (await acs.project.getInfo()).path ?? undefined,
});
process.onStdout((chunk) => console.log(chunk));
await process.write("hello\n");
await process.closeStdin();
```

### Approval scopes

The approval dialog shows the plugin, executable, arguments, working directory, and environment variable names. It masks environment values. Arguments appear in a scrollable, selectable field. Embedded newlines and control characters are escaped. The dialog warns when a command is a package manager, a known network tool, a shell, or an interpreter.

Every command requires approval because ACS cannot know whether an unknown command is safe. `acs.terminal.resolve()` does not run a command or start a process, so it does not need approval.

The dialog offers three approval scopes:

- **Run once** allows only the displayed request.
- **Allow this command for this session** skips the dialog for the same plugin and the same exact executable, arguments, working directory, and environment until ACS restarts. The rule is not saved across app restarts.
- **Always allow this exact command for this plugin** saves the same exact rule for this plugin. The rule is loaded after a restart and remains until the plugin is uninstalled. ACS stores only a hash of environment values, not the values themselves.

The dialog also offers **Deny this command for this session**. Choose it with **Deny** to reject matching requests for the rest of the ACS session without showing the dialog again. This rule is not saved across restarts. It applies only to the same plugin, executable, arguments, and working directory. A normal **Deny** rejects only the current request.

If the plugin is disabled, reloaded, or unloaded while a command is waiting for approval or running, the approval is cancelled and the process is stopped.

```ts
try {
  const result = await acs.terminal.run({
    executable: "git",
    args: ["status", "--short"],
    cwd: (await acs.project.getInfo()).path ?? undefined,
  });
  if (result.exitCode === 0) {
    await acs.ui.showDialog("Git status", result.stdout || "No changes.");
  } else {
    await acs.ui.showDialog("Git status failed", result.stderr || "Unknown error.");
  }
} catch (error) {
  await acs.ui.showDialog("Command not run", String(error));
}
```

## Filesystem API

`acs.fs` provides project and plugin-scoped file access. Paths without a prefix resolve against the open project root from `acs.project.getInfo().path`. Absolute paths are allowed only when they remain inside that root. Requests fail when no project is open or when a path escapes its scope.

For Flutter projects, `project.path` is the Flutter root while `project.gradlePath` and `project.workspacePath` point at the `android/` workspace. Paths obtained from `acs.gradle` are relative to the Gradle workspace, so either prefix them with `android/` or pass the absolute module directory from `acs.gradle.getProjects()`. Use `acs.fs.resolve()` to confirm the canonical host path before writing.

Use `plugin:` for the plugin install directory and `data:` for the persistent data directory. Each scope is confined to its own canonical root. Paths that escape with `..` or symbolic links are rejected.

Changes inside `plugin:` and `data:` do not need approval because they affect plugin-owned files. Project changes still use the approval flow below. Updates replace files in `plugin:`. Store persistent state in `data:`.

```ts
const manifest = await acs.fs.readFile("plugin:plugin.json");
await acs.fs.mkdir("data:cache");
await acs.fs.writeFile("data:cache/state.json", "{}");
await acs.fs.writeFile("data:settings.json", "{}");
```

| Method | Meaning |
|---|---|
| `resolve(path)` | Resolves a path without reading or writing. Returns `{ path, absolutePath, root, scope }` where `absolutePath` and `root` are canonical host paths. |
| `readFile(path, options?)` | Reads text. `offset` defaults to 0. `length` is a character count and defaults to the rest of the file. |
| `readBinary(path, options?)` | Reads a byte range and returns base64. `offset` defaults to 0. `length` defaults to the rest of the file. |
| `writeFile(path, content, options?)` | Writes text (`encoding: "utf8"`, the default) or base64 (`encoding: "base64"`). Project writes require approval. Plugin-scope writes do not. Creates missing parent directories. |
| `mkdir(path)` | Creates a directory and any missing parents. Project creation requires approval. |
| `delete(path)` | Deletes a file or an empty directory. Recursive deletion is not supported. |
| `move(from, to)` | Moves a file or directory. Both paths must use the same scope. The destination must not exist. |
| `rename(from, to)` | Alias for `move`. |
| `copy(from, to)` | Copies a file or directory. Both paths must use the same scope. The destination must not exist. Directory copies reject symbolic links. |
| `listDir(path?)` | Lists a directory. Defaults to `.`. |
| `stat(path)` | Returns type, size, last modified time, and readable/writable/executable flags. |
| `setExecutable(path, executable?)` | Changes the executable bit for a file in `plugin:` or `data:`. Project files are rejected. |
| `search(query, path?, options?)` | Searches names and, with `content: true`, file contents. Defaults to `.`. |
| `watch(path)` | Watches a file or directory and returns a handle with `onChange` and `dispose()`. `onChange` returns an unsubscribe function. |

Project changes show the plugin, operation, path, and content summary. Move and copy requests show both paths. **Allow once** performs one operation. **Allow this operation for this session** skips approval for the same operation until ACS restarts. **Always allow this exact operation for this plugin** saves the operation and paths until uninstall.

For `writeFile` and `mkdir`, the dialog also offers **Always allow writes in this folder**. This allows later writes and directory creation below the parent folder. Exact-operation and folder rules are stored separately for each plugin. Denial and cancellation reject the promise and leave the filesystem unchanged.

```ts
const target = await acs.fs.resolve("app/src/main/res/drawable/ic_test.xml");
console.log(target.absolutePath, target.root);
const entries = await acs.fs.listDir("src");
const readme = await acs.fs.readFile("README.md");
const range = await acs.fs.readFile("large.log", { offset: 10_000, length: 5_000 });
const binary = await acs.fs.readBinary("assets/icon.png", { length: 4_096 });
await acs.fs.writeFile("scratch.txt", "notes");
await acs.fs.writeFile("copy.bin", binary.content, { encoding: "base64" });
await acs.fs.mkdir("generated");
await acs.fs.copy("scratch.txt", "generated/scratch.txt");
await acs.fs.move("generated/scratch.txt", "scratch-2.txt");
await acs.fs.delete("scratch-2.txt");
const matches = await acs.fs.search("TODO", "src", { content: true, maxResults: 20 });
const watcher = await acs.fs.watch("src");
watcher.onChange((event) => console.log(event.type, event.path));
await watcher.dispose();
```

The host does not cap reads, directory listings, searches, or writes. If `length` is omitted, `readFile` and `readBinary` read to the end of the file. Set `length` to read a range. Content search skips files that look binary. `maxResults` defaults to 100 and has no upper limit.

Name and content searches skip common generated directories, including `.git`, `node_modules`, `build`, `.gradle`, and `.idea`. They apply common `.gitignore` patterns from the project root down. The matcher supports `*`, `?`, `**`, leading `/`, trailing `/`, and `!` negation. It does not implement all of Git's ignore rules.

Current limitations: there is no opt-in external path scope outside the project, plugin install, and plugin data directories. Delete is non-recursive, move and copy never overwrite an existing destination, both paths must use the same scope, and directory copies reject symbolic links. There is no directory-tree copy progress or cancellation API.

## HTML editor views

Views declared in `plugin.json` run in an ACS-managed WebView. The host bridge injects the same `acs` API used by action scripts into local plugin pages. Views can load local web assets from the plugin folder. See [Custom editor views](manifest-reference.md#custom-editor-views) for placement options.

Plugin views can navigate to HTTP and HTTPS websites. Only local plugin pages receive the `acs` bridge. External websites do not.

Browser popups open in an in-app window. Android Back moves through that window's history, then closes it. In a plugin tab, Android Back moves through the page history. Pages can use alert, confirm, and prompt dialogs, file input selection, and fullscreen content. See [ChatGPT Web](../examples/chatgpt-web/README.md) for a remote-site example.
