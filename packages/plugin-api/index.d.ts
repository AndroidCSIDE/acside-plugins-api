/*
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 nullij
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

interface AcsPluginApi {
  readonly editor: AcsEditorApi;
  readonly project: AcsProjectApi;
  readonly plugin: AcsPluginApiInfo;
  readonly ui: AcsPluginUiApi;
  readonly lsp: AcsPluginLspApi;
  readonly format: AcsPluginFormatApi;
  readonly gradle: AcsGradleApi;
  readonly fileTree: AcsFileTreeApi;
  readonly terminal: AcsTerminalApi;
  readonly fs: AcsFsApi;
  readonly templates: AcsTemplateApi;
}

/**
 * Project-template file helpers.
 *
 * These methods are available while the host is creating a project from a template declared in
 * `templates.json`. Paths are relative to the new project directory, or absolute paths inside it.
 * The host creates missing parent directories automatically.
 */
interface AcsTemplateApi {
  /** Writes a UTF-8 text file inside the new project. */
  writeFile(path: string, content: string): Promise<AcsTemplateWriteResult>;
  /** Creates a directory chain inside the new project. */
  mkdirs(path: string): Promise<AcsTemplateWriteResult>;
  /** Creates the standard Android source and resource directories. */
  createStandardStructure(packageId: string): Promise<AcsTemplateProjectStructure>;
}

interface AcsTemplateWriteResult {
  readonly path: string;
  readonly success: boolean;
}

interface AcsTemplateProjectStructure {
  readonly projectDir: string;
  readonly mainSrcDir: string;
  readonly javaDir: string;
  readonly resDir: string;
  readonly layoutDir: string;
  readonly valuesDir: string;
  readonly drawableDir: string;
  readonly manifestFile: string;
  readonly packageId: string;
  readonly packagePath: string;
}

/** Options passed to a project-template function declared in `templates.json`. */
interface AcsProjectTemplateOptions {
  readonly displayName: string;
  readonly templateType: string;
  readonly projectName: string;
  readonly packageId: string;
  readonly minSdk: number;
  readonly useKts: boolean;
  readonly saveLocation: string;
  readonly projectDir: string;
  readonly languageType: string;
  /**
   * Values from the template's `wizard.fields`. Boolean fields use `"true"` and `"false"`.
   * The map is empty when the template does not declare a custom options page.
   */
  readonly customFields: Readonly<Record<string, string>>;
}

interface AcsPluginApiInfo {
  /**
   * Returns the current plugin's stable ID, manifest version, install directory, and persistent
   * data directory. The install directory is replaced on update. The data directory survives
   * updates and is deleted on uninstall.
   */
  getInfo(): Promise<AcsPluginInfo>;
}

interface AcsPluginInfo {
  readonly id: string;
  readonly version: string;
  /** Absolute path to the plugin install directory. */
  readonly path: string;
  /** Absolute path to the persistent per-plugin data directory. */
  readonly dataPath: string;
}

interface AcsProjectApi {
  /** Returns a snapshot of the project currently open in the editor. */
  getInfo(): Promise<AcsProjectInfo>;
}

interface AcsProjectInfo {
  readonly isOpen: boolean;
  readonly name: string | null;
  /** Canonical absolute filesystem path to the project root, or null when no project is open. */
  readonly path: string | null;
  /** ACS workspace directory used by editor and terminal, or null when no project is open. */
  readonly workspacePath: string | null;
  /** Gradle project directory, or null if this workspace is not available. */
  readonly gradlePath: string | null;
  readonly rootUri: string | null;
  readonly type: "flutter" | "android" | "gradle" | "plain" | "unknown";
  readonly isFlutterProject: boolean;
  readonly isAndroidProject: boolean;
  readonly isGradleProject: boolean;
  readonly hasGitRepository: boolean;
  readonly hasGradleWrapper: boolean;
  readonly hasGradleBuild: boolean;
  readonly hasPubspec: boolean;
  readonly hasAndroidManifest: boolean;
}

interface AcsGradleApi {
  /** Returns Gradle version, wrapper status, JVM, and sync state. Resolves to null outside Gradle projects. */
  getInfo(): Promise<AcsGradleInfo | null>;
  /** Returns the root project and subprojects. */
  getProjects(): Promise<readonly AcsGradleProject[]>;
  /** Returns the resolved classpath for a project and configuration. */
  getClasspath(options?: AcsGradleClasspathOptions): Promise<AcsGradleClasspath | null>;
  /** Returns available tasks, optionally filtered by project path. */
  getTasks(options?: AcsGradleTaskOptions): Promise<readonly AcsGradleTask[]>;
  /** Runs Gradle tasks after the same approval flow as `terminal.run()`. */
  runTask(request: AcsGradleRunRequest): Promise<AcsGradleRunHandle>;
  /** Re-syncs the Gradle model. */
  sync(): Promise<{ success: boolean }>;
  /** Registers a model-change callback and returns an unsubscribe function. */
  onDidChangeModel(callback: () => void): () => void;
}

interface AcsGradleInfo {
  readonly path: string;
  readonly version: string | null;
  readonly hasWrapper: boolean;
  readonly jvm: string | null;
  readonly syncState: "idle" | "syncing" | "building" | "success" | "failed";
}

interface AcsGradleProject {
  readonly path: string;
  readonly name: string;
  readonly dir: string;
}

interface AcsGradleClasspathOptions {
  projectPath?: string;
  configuration?: string;
  sourceSet?: string;
}

interface AcsGradleClasspath {
  readonly projectPath: string;
  readonly entries: readonly AcsGradleClasspathEntry[];
}

interface AcsGradleClasspathEntry {
  readonly jar: string;
  readonly sources: string | null;
  readonly javadoc: string | null;
  readonly coordinates: string | null;
  readonly scope: "project" | "external";
}

interface AcsGradleTaskOptions {
  projectPath?: string;
  group?: string;
}

interface AcsGradleTask {
  readonly path: string;
  readonly name: string;
  readonly group: string | null;
  readonly description: string | null;
}

interface AcsGradleRunRequest {
  tasks: string[];
  args?: string[];
  projectPath?: string;
  env?: Record<string, string>;
}

interface AcsGradleRunResult {
  readonly success: boolean;
  readonly durationMs: number;
  readonly error?: string;
}

interface AcsGradleRunHandle {
  readonly runId: string;
  onOutput(callback: (data: string, stream: "stdout" | "stderr") => void): () => void;
  onProgress(callback: (event: { message: string; percent?: number }) => void): () => void;
  onFinish(callback: (result: AcsGradleRunResult) => void): () => void;
  cancel(): Promise<{ cancelled: boolean }>;
}

interface AcsFileTreeApi {
  /** Lists icon themes contributed by enabled plugins. */
  getIconThemes(): Promise<{ readonly themes: readonly AcsFileIconThemeInfo[] }>;
  /** Selects a contributed icon theme, or restores the built-in file icons with null. */
  setIconTheme(themeId: string | null): Promise<{ selected: boolean }>;
  /** Returns the selected theme id, or null when built-in icons are active. */
  getIconTheme(): Promise<{ themeId: string | null }>;
}

interface AcsFileIconThemeInfo {
  readonly id: string;
  readonly name: string;
  readonly pluginId: string;
}

interface AcsTerminalApi {
  /**
   * Resolves an executable without starting a process.
   *
   * A bare name is checked in the ACS environment PATH and then in the plugin directories. A
   * relative path is resolved from the plugin install directory, or from the persistent data
   * directory when it uses the `data:` prefix. `${pluginDir}` and `${pluginDataDir}` are expanded.
   *
   * This check does not show an approval dialog. The promise rejects when the name is invalid or
   * the plugin is inactive.
   */
  resolve(executable: string): Promise<AcsExecutableResolution>;

  /**
   * Requests a terminal command from the ACS host.
   *
   * ACS validates the request, resolves the executable and working directory, and shows an
   * approval dialog before the process starts. The dialog can allow only the displayed command,
   * allow it for the current session, or always allow this exact command for this plugin. Deny
   * and cancellation reject the promise and start nothing.
   *
   * Session rules are not saved across app restarts. Persistent rules are saved until the plugin
   * is uninstalled. Every rule applies only to the same plugin and the same exact executable,
   * arguments, and working directory.
   *
   * When the user selects Deny with "Deny this command for this session", the same command is
   * rejected for the rest of the current ACS process session without showing the dialog again.
   * The denial is not saved across app restarts and does not apply to other plugins or commands.
   *
   * Arguments are passed directly to the executable. ACS does not run the request through a
   * shell and does not expand environment variables, glob patterns, or redirections.
   *
   * The promise rejects with an Error when the request is invalid, the executable or working
   * directory cannot be resolved, the command is denied, or the command is cancelled.
   */
  run(request: AcsTerminalCommandRequest): Promise<AcsTerminalCommandResult>;

  /**
   * Starts a long-lived process after the same approval flow as `run()`.
   *
   * The approval dialog can remember the exact command for the current session or for this
   * plugin across restarts. Stdin stays open so the plugin can write to the process. Stdout,
   * stderr, and exit are delivered through callbacks on the returned handle. `timeoutMs` is
   * ignored for spawned processes. Call `kill()` to stop them.
   */
  spawn(request: AcsTerminalCommandRequest): Promise<AcsTerminalProcess>;

  /**
   * Lists processes started by this plugin that are still running.
   *
   * The result includes both one-shot `run()` commands that are still executing and long-lived
   * `spawn()` processes. It never includes processes owned by another plugin. Environment values
   * are not returned.
   */
  list(): Promise<readonly AcsTerminalProcessInfo[]>;

  /**
   * Stops a process owned by this plugin by ID. This is useful for a process discovered through
   * `list()` after a view reload, when the original handle is no longer available.
   */
  kill(processId: string): Promise<{ killed: boolean }>;
}

interface AcsTerminalProcess {
  readonly processId: string;
  write(data: string): Promise<{ written: boolean }>;
  closeStdin(): Promise<{ closed: boolean }>;
  /** Registers a stdout callback and returns a function that unsubscribes it. */
  onStdout(callback: (data: string) => void): () => void;
  /** Registers a stderr callback and returns a function that unsubscribes it. */
  onStderr(callback: (data: string) => void): () => void;
  /** Registers an exit callback and returns a function that unsubscribes it. */
  onExit(callback: (exitCode: number | null) => void): () => void;
  kill(): Promise<{ killed: boolean }>;
}

interface AcsTerminalProcessInfo {
  readonly processId: string;
  /** True for a long-lived process created by `spawn()`, false for `run()`. */
  readonly spawned: boolean;
  readonly executable: string;
  readonly args: readonly string[];
  readonly cwd: string;
  /** Unix epoch time in milliseconds when the process was started. */
  readonly startedAt: number;
}

interface AcsFsReadOptions {
  /** Character offset for a text read. Defaults to 0. */
  offset?: number;
  /** Maximum characters to return. When omitted, reads to the end of the file. */
  length?: number;
}

interface AcsFsBinaryReadOptions {
  /** Byte offset. Defaults to 0. */
  offset?: number;
  /** Maximum bytes to return. When omitted, reads to the end of the file. */
  length?: number;
}

interface AcsFsWriteOptions {
  /** `utf8` for text (the default) or `base64` for binary content. */
  encoding?: "utf8" | "base64";
}

interface AcsFsSearchOptions {
  /** Search file contents in addition to file and directory names. Defaults to false. */
  content?: boolean;
  /** Treat the query as a regular expression for content search. Defaults to false. */
  regex?: boolean;
  /** Use case-sensitive matching. Defaults to false. */
  caseSensitive?: boolean;
  /** Maximum number of results. Defaults to 100. There is no upper limit. */
  maxResults?: number;
}

/**
 * Project and plugin-scoped filesystem access.
 *
 * Paths without a prefix are project-relative. `plugin:` selects the plugin install directory and
 * `data:` selects the persistent per-plugin data directory. Both plugin scopes are confined to
 * their canonical root. Mutations inside `plugin:` or `data:` do not show approval dialogs because
 * they only affect plugin-owned files.
 */
interface AcsFsApi {
  /** Resolves a path to its canonical absolute location and owning scope. */
  resolve(path: string): Promise<AcsFsResolveResult>;
  /** Reads a text file or a character range in a project or plugin scope. */
  readFile(path: string, options?: AcsFsReadOptions): Promise<AcsFsReadResult>;
  /** Reads a byte range as base64. Use `writeFile(..., { encoding: "base64" })` to write it back. */
  readBinary(path: string, options?: AcsFsBinaryReadOptions): Promise<AcsFsBinaryReadResult>;
  /**
   * Writes a text or base64 file. Project writes require approval. Writes to `plugin:` and `data:`
   * do not. Missing parent directories are created.
   */
  writeFile(path: string, content: string, options?: AcsFsWriteOptions): Promise<AcsFsWriteResult>;
  /** Creates a directory and any missing parents. Project creation requires approval. */
  mkdir(path: string): Promise<AcsFsOperationResult>;
  /** Deletes a file or an empty directory. Recursive deletion is not supported. */
  delete(path: string): Promise<AcsFsOperationResult>;
  /** Moves a file or directory. Both paths must use the same scope. The destination must not exist. */
  move(from: string, to: string): Promise<AcsFsMoveResult>;
  /** Alias for `move`. */
  rename(from: string, to: string): Promise<AcsFsMoveResult>;
  /** Copies a file or directory. Both paths must use the same scope. The destination must not exist. */
  copy(from: string, to: string): Promise<AcsFsMoveResult>;
  /** Lists entries in a project or plugin directory. Defaults to the project root. */
  listDir(path?: string): Promise<AcsFsListResult>;
  /** Returns metadata for a project or plugin file or directory. */
  stat(path: string): Promise<AcsFsStatResult>;
  /**
   * Changes the executable bit for a file in `plugin:` or `data:`. Project files cannot be changed
   * this way. This is how a plugin marks a downloaded binary before passing it to `lsp.registerServer`
   * or `terminal.run`.
   */
  setExecutable(path: string, executable?: boolean): Promise<AcsFsExecutableResult>;
  /**
   * Searches names, and optionally contents, under a project or plugin path. Content search respects
   * common `.gitignore` patterns and skips generated directories such as `node_modules` and `build`.
   */
  search(query: string, path?: string, options?: AcsFsSearchOptions): Promise<AcsFsSearchResult>;
  /**
   * Watches a project or plugin file or directory. Changes are delivered through `onChange` on the
   * returned watcher. Call `dispose()` when finished.
   */
  watch(path: string): Promise<AcsFsWatcher>;
}

interface AcsFsResolveResult {
  /** Project-relative or scope-prefixed path. */
  readonly path: string;
  /** Canonical absolute host path used by the operation. */
  readonly absolutePath: string;
  /** Canonical root of the selected scope. */
  readonly root: string;
  readonly scope: "project" | "plugin" | "data";
}

interface AcsFsReadResult {
  readonly path: string;
  /** Canonical absolute host path used by the read. */
  readonly absolutePath: string;
  readonly content: string;
  readonly offset: number;
  readonly length: number;
  readonly size: number;
  readonly truncated: boolean;
}

interface AcsFsBinaryReadResult {
  readonly path: string;
  /** Canonical absolute host path used by the read. */
  readonly absolutePath: string;
  readonly content: string;
  readonly encoding: "base64";
  readonly offset: number;
  readonly length: number;
  readonly size: number;
  readonly truncated: boolean;
}

interface AcsFsOperationResult {
  readonly path: string;
  readonly success: boolean;
}

interface AcsFsMoveResult {
  readonly from: string;
  readonly to: string;
  readonly success: boolean;
}

interface AcsFsWriteResult {
  readonly path: string;
  /** Canonical absolute host path used by the write. */
  readonly absolutePath: string;
  readonly success: boolean;
  readonly writtenBytes: number;
}

interface AcsFsListEntry {
  readonly name: string;
  readonly type: "file" | "directory";
  readonly size: number;
}

interface AcsFsListResult {
  readonly path: string;
  readonly entries: readonly AcsFsListEntry[];
  readonly truncated: boolean;
}

interface AcsFsStatResult {
  readonly path: string;
  /** Canonical absolute host path used by the operation. */
  readonly absolutePath: string;
  readonly type: "file" | "directory";
  readonly size: number;
  readonly lastModified: number;
  readonly readable: boolean;
  readonly writable: boolean;
  readonly executable: boolean;
}

interface AcsFsExecutableResult {
  readonly path: string;
  readonly executable: boolean;
}

interface AcsFsSearchNameEntry {
  readonly name: string;
  readonly path: string;
  readonly type: "file" | "directory";
}

interface AcsFsSearchContentEntry {
  readonly name: string;
  readonly path: string;
  readonly type: "content";
  /** 1-based line number. */
  readonly line: number;
  readonly preview: string;
}

type AcsFsSearchEntry = AcsFsSearchNameEntry | AcsFsSearchContentEntry;

interface AcsFsSearchResult {
  readonly query: string;
  readonly results: readonly AcsFsSearchEntry[];
  readonly truncated: boolean;
}

interface AcsFsChangeEvent {
  readonly path: string;
  readonly type: "created" | "deleted" | "modified" | "moved";
}

interface AcsFsWatcher {
  readonly watchId: string;
  /** Registers a change callback and returns a function that unsubscribes it. */
  onChange(callback: (event: AcsFsChangeEvent) => void): () => void;
  dispose(): Promise<void>;
}

interface AcsExecutableResolution {
  /** True when the executable is available on PATH. */
  readonly available: boolean;
  /** Canonical path to the executable, or null when it is not available. */
  readonly path: string | null;
}

interface AcsTerminalCommandRequest {
  /**
   * Executable name or path. A bare name is resolved from the ACS environment PATH and then from
   * the plugin directories. A relative path is resolved from the working directory and then from
   * the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded to absolute
   * paths.
   */
  executable: string;
  /** Arguments passed directly to the executable. No shell parsing is performed. */
  args?: string[];
  /**
   * Working directory. Relative paths are resolved against the active project root, or the
   * ACS home directory when no project is open. `plugin:` and `data:` prefixes select the
   * plugin install and persistent data directories. The directory must already exist.
   */
  cwd?: string;
  /** Maximum run time in milliseconds. When omitted, the command has no timeout. */
  timeoutMs?: number;
  /**
   * Extra environment variables for the child process. Keys must be valid POSIX names. Values are
   * shown masked in the approval dialog and are included in the remembered exact-command match.
   * Only a hash of the values is stored for persistent rules.
   */
  env?: Record<string, string>;
}

interface AcsTerminalCommandResult {
  /** Process exit code, or null when the command timed out. */
  readonly exitCode: number | null;
  /** Standard output captured from the process. */
  readonly stdout: string;
  /** Standard error captured from the process. */
  readonly stderr: string;
  /** True when the command exceeded timeoutMs and was stopped. */
  readonly timedOut: boolean;
  /** True when stdout or stderr could not be fully drained before the command completed. */
  readonly truncated: boolean;
  /** Elapsed run time in milliseconds. */
  readonly durationMs: number;
}

interface AcsEditorFileInfo {
  readonly path: string;
  readonly name: string;
  readonly hasUnsavedChanges: boolean;
}

interface AcsTextPosition {
  readonly line: number;
  readonly character: number;
}

interface AcsTextRange {
  readonly start: AcsTextPosition;
  readonly end: AcsTextPosition;
}

interface AcsTextEdit {
  readonly range: AcsTextRange;
  readonly newText: string;
}

type AcsFileOperation =
  | { kind: "create"; path: string }
  | { kind: "rename"; from: string; to: string }
  | { kind: "delete"; path: string };

interface AcsWorkspaceEdit {
  /** Keyed by absolute path or `file://` URI. */
  changes?: Record<string, AcsTextEdit[]>;
  fileOperations?: AcsFileOperation[];
}

/** Context passed to a gutter action click handler. */
interface AcsGutterActionContext {
  /** Stable action id supplied when the action was created. */
  readonly actionId: string;
  /** Zero-based line the icon is bound to. */
  readonly line: number;
  /** Zero-based column reported by the editor, normally 0. */
  readonly column: number;
  /** Absolute path of the active file, or null when the file has no path. */
  readonly path: string | null;
  /** Text of the line the icon is bound to. */
  readonly lineText: string;
}

interface AcsGutterActionOptions {
  /** Stable id, unique within this plugin. */
  id: string;
  /** Human-readable title. Defaults to the id. */
  title?: string;
  /**
   * Relative path to a self-contained Android XML drawable inside the plugin folder. Raster
   * images such as PNG, JPEG, WebP, GIF, BMP, and SVG are rejected.
   */
  iconPath?: string;
  /** Built-in action icon name used when `iconPath` is absent. */
  iconName?: string;
  /** Zero-based line to bind initially. Omit to create the action without an icon. */
  line?: number;
  /** Called when the gutter icon is tapped. */
  onClick?: (context: AcsGutterActionContext) => void | Promise<void>;
}

interface AcsGutterActionHandle {
  readonly id: string;
  /**
   * Shows the icon on the given zero-based line, or removes it when `null`. The action is
   * registered on the active editor when needed.
   */
  setLine(line: number | null): Promise<{ bound: boolean }>;
  /** Removes the action and its icon from every editor it was bound to. */
  dispose(): Promise<{ disposed: boolean }>;
}

interface AcsGutterActionInfo {
  readonly id: string;
  readonly title: string;
  /** Zero-based line on the active editor, or null when the action is not bound there. */
  readonly line: number | null;
}

interface AcsEditorApi {
  /** True when an editor is currently visible and ready. */
  isAvailable(): Promise<boolean>;
  getText(): Promise<string>;
  setText(text: string): Promise<void>;
  getCurrentLine(): Promise<number>;
  getCurrentColumn(): Promise<number>;
  hasSelection(): Promise<boolean>;
  getSelectedText(): Promise<string | null>;
  setCursor(line: number, column: number): Promise<void>;
  selectAll(): Promise<void>;
  insertText(text: string): Promise<void>;
  deleteSelection(): Promise<void>;
  /**
   * Runs the editor's Format action. A registered plugin formatter is used first. Otherwise, the
   * active language server is asked to format the document. External formatter runs follow the
   * same approval flow as `acs.terminal.run()`.
   *
   * `formatted` is `true` when a plugin formatter completed before the promise resolved. When it
   * is `false`, language-server formatting was requested asynchronously and may finish later.
   */
  formatDocument(): Promise<{ formatted: boolean }>;
  /**
   * Applies structured LSP-style text edits to the active document, or to `path` when supplied.
   * Edits for the active document become one undo step and keep the cursor position where possible.
   * Edits to other files are written to disk with the same approval rules as `acs.fs.writeFile()`.
   */
  applyEdits(edits: AcsTextEdit[], path?: string): Promise<{ applied: boolean }>;
  /**
   * Applies changes to several files plus optional file operations. `label` is reserved for the
   * undo/approval description.
   */
  applyWorkspaceEdit(edit: AcsWorkspaceEdit, label?: string): Promise<{ applied: boolean }>;
  /**
   * Creates an action with an icon in the editor's line-number gutter. When `line` is supplied
   * and an editor is available, the icon is bound immediately. Otherwise, call `setLine()` on the
   * returned handle. Clicking the icon calls `onClick` with the line and file context.
   *
   * The icon uses `iconPath` when present, then `iconName`, then the default extension icon.
   * Only one gutter action can be bound per line. Binding a different action to an occupied line
   * rejects the request.
   */
  createGutterAction(options: AcsGutterActionOptions): Promise<AcsGutterActionHandle>;
  /** Returns the gutter actions created by this plugin on the active editor. */
  getGutterActions(): Promise<AcsGutterActionInfo[]>;
  /** Returns the active file, or null when no file is open. */
  getActiveFile(): Promise<AcsEditorFileInfo | null>;
  /**
   * Asks the editor screen to open `path`. Opening is asynchronous. `requested` only means the
   * request was accepted by a mounted editor screen.
   */
  openFile(path: string): Promise<{ requested: boolean }>;
  /** Registers an active-file callback and returns an unsubscribe function. */
  onDidChangeActiveFile(callback: (event: { path: string | null }) => void): () => void;
  /** Registers a text-change callback and returns an unsubscribe function. */
  onDidChangeText(callback: (event: { path: string; content: string }) => void): () => void;
}

interface AcsInputBoxOptions {
  title?: string;
  message?: string;
  placeholder?: string;
  value?: string;
  password?: boolean;
}

interface AcsQuickPickOptions {
  title?: string;
}

/** Material 3 color tokens currently applied by the IDE, as CSS color strings. */
interface AcsPluginThemeColors {
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryContainer: string;
  readonly onPrimaryContainer: string;
  readonly inversePrimary: string;
  readonly secondary: string;
  readonly onSecondary: string;
  readonly secondaryContainer: string;
  readonly onSecondaryContainer: string;
  readonly tertiary: string;
  readonly onTertiary: string;
  readonly tertiaryContainer: string;
  readonly onTertiaryContainer: string;
  readonly error: string;
  readonly onError: string;
  readonly errorContainer: string;
  readonly onErrorContainer: string;
  readonly background: string;
  /** Alias for `background`. */
  readonly backgroundColor: string;
  readonly onBackground: string;
  readonly surface: string;
  readonly onSurface: string;
  readonly surfaceVariant: string;
  readonly onSurfaceVariant: string;
  readonly surfaceTint: string;
  readonly inverseSurface: string;
  readonly inverseOnSurface: string;
  readonly outline: string;
  readonly outlineVariant: string;
  readonly scrim: string;
  readonly surfaceBright: string;
  readonly surfaceContainer: string;
  readonly surfaceContainerHigh: string;
  readonly surfaceContainerHighest: string;
  readonly surfaceContainerLow: string;
  readonly surfaceContainerLowest: string;
  readonly surfaceDim: string;
  readonly primaryFixed: string;
  readonly primaryFixedDim: string;
  readonly onPrimaryFixed: string;
  readonly onPrimaryFixedVariant: string;
  readonly secondaryFixed: string;
  readonly secondaryFixedDim: string;
  readonly onSecondaryFixed: string;
  readonly onSecondaryFixedVariant: string;
  readonly tertiaryFixed: string;
  readonly tertiaryFixedDim: string;
  readonly onTertiaryFixed: string;
  readonly onTertiaryFixedVariant: string;
}

interface AcsPluginTheme {
  /** The user's IDE theme preference. */
  readonly mode: "light" | "dark" | "system";
  /** The color scheme currently applied by the IDE. */
  readonly colorScheme: "light" | "dark";
  /** Material 3 color tokens currently applied by the IDE, as CSS color strings. */
  readonly colors: AcsPluginThemeColors;
}

interface AcsPluginUiApi {
  /**
   * Returns the IDE theme preference, the color scheme currently applied, and its color tokens.
   *
   * `mode` is `light`, `dark`, or `system`. `colorScheme` is the resolved `light` or `dark`
   * scheme after the preference, look, and device setting are applied. `colors` contains
   * Material 3 color tokens such as `background`, `primary`, `surface`, and their matching
   * foreground tokens, formatted as CSS color strings.
   */
  getTheme(): Promise<AcsPluginTheme>;
  /**
   * Subscribes to IDE theme changes. The listener runs once with the current theme and again
   * whenever the preference, resolved color scheme, or color tokens change. Returns an
   * unsubscribe function.
   */
  onDidChangeTheme(listener: (theme: AcsPluginTheme) => void): () => void;
  /** Opens a dialog view from this plugin. Rejects if the id is not one of its dialog views. */
  openView(viewId: string): Promise<{ opened: boolean }>;
  /** Shows a simple informational dialog and resolves once it is displayed. */
  showDialog(title: string, message: string): Promise<{ shown: boolean }>;
  /** Shows a confirmation dialog and resolves with the user's choice. */
  showConfirm(title: string, message: string): Promise<{ confirmed: boolean }>;
  /** Shows a single-line input dialog. Resolves with null when cancelled. */
  showInputBox(options?: AcsInputBoxOptions): Promise<{ value: string | null }>;
  /** Shows a list picker. Resolves with null when cancelled. */
  showQuickPick(
    items: string[],
    options?: AcsQuickPickOptions,
  ): Promise<{ value: string | null }>;
}

interface AcsPluginLspApi {
  registerServer(contribution: AcsLanguageServerContribution): Promise<{ registered: boolean }>;
  unregisterServer(languageId: string): Promise<{ unregistered: boolean }>;
  isServerRunning(languageId: string): Promise<boolean>;
  /** Stops and restarts the server registered by this plugin. */
  restartServer(languageId: string): Promise<{ restarted: boolean }>;
  /** Sends `workspace/executeCommand` to the server registered by this plugin. */
  executeCommand(languageId: string, command: string, args?: unknown[]): Promise<unknown>;
  /** Sends `workspace/didChangeConfiguration` and answers future configuration requests. */
  updateSettings(languageId: string, settings: Record<string, unknown>): Promise<void>;
  /** Registers a server-state callback and returns an unsubscribe function. */
  onDidChangeServerState(
    callback: (event: AcsLanguageServerStateEvent) => void,
  ): () => void;
}

interface AcsLanguageServerStateEvent {
  readonly languageId: string;
  readonly state: "starting" | "running" | "stopped" | "error";
}

interface AcsLanguageServerContribution {
  languageId: string;
  extensions: string[];
  /**
   * Executable name or path. A bare name is resolved from the ACS environment PATH and then from
   * the plugin directories. A relative path is resolved from the plugin install directory.
   * `${pluginDir}` and `${pluginDataDir}` are expanded to absolute paths.
   */
  command: string;
  /** Arguments passed directly to the executable. Defaults to an empty list. */
  args?: string[];
  environment?: Record<string, string>;
  initializationOptions?: Record<string, unknown>;
  /** Initial settings returned for `workspace/configuration` and sent on changes. */
  settings?: Record<string, unknown>;
}

interface AcsPluginFormatApi {
  /**
   * Registers an external formatter for a language. The formatter command is resolved with the
   * same rules as `lsp.registerServer`: PATH first, then the plugin directories, with
   * `${pluginDir}` and `${pluginDataDir}` expanded.
   *
   * The first run shows the same approval dialog as `terminal.run()`. The user can remember the
   * exact command for the session or for this plugin. The document is written to stdin and the
   * formatted document is read from stdout.
   */
  registerFormatter(contribution: AcsFormatterContribution): Promise<{ registered: boolean }>;
  /** Removes the formatter registered by this plugin for `languageId`. */
  unregisterFormatter(languageId: string): Promise<{ unregistered: boolean }>;
}

interface AcsFormatterContribution {
  /** Language ID used by the editor, for example `shellscript` or `bash`. */
  languageId: string;
  /** File extensions handled by the formatter, without a leading dot. */
  extensions: string[];
  /** Executable name or path. */
  command: string;
  /** Arguments for whole-document formatting. */
  args?: string[];
  /** Optional arguments for range formatting. */
  rangeArgs?: string[];
  environment?: Record<string, string>;
}

interface AcsPluginActionContext {
  readonly pluginId: string;
  readonly actionId: string;
  /** Absolute path to the plugin install directory. */
  readonly pluginDir: string;
  /** Absolute path to the persistent per-plugin data directory. */
  readonly pluginDataDir: string;
}

type AcsPluginAction = (
  arguments_: unknown,
  api: AcsPluginApi,
  context: AcsPluginActionContext,
) => unknown | Promise<unknown>;

interface AcsPluginDefinition {
  readonly actions: Record<string, AcsPluginAction>;
}

/** A script condition evaluated before the host auto-opens a plugin view. */
interface AcsAutoOpenCondition {
  /** Expression evaluated with `acs` available. A truthy result opens the view. */
  when: string;
}

/** Script execution settings for an editor context-menu action. */
interface AcsEditorContextMenuPluginConfig {
  /** Only `javascript` is supported. */
  runtime?: "javascript";
  /** Relative path to the compiled script file. */
  script: string;
  /** Function in `acsPlugin.actions` to invoke. */
  function: string;
  /** Optional arguments passed as the first action argument. */
  arguments?: unknown[];
}

/**
 * One node in the editor's text-selection context menu.
 *
 * A node with `children` is a submenu. A node without children must reference an existing
 * `actions.json` action with `action`, or declare an inline `pluginConfig`. Nesting is recursive.
 * The same node shape is accepted by `contributes.editorContextMenu` and by top-level
 * `actions.json` entries that declare `children`.
 */
interface AcsEditorContextMenuAction {
  /** Unique id within this plugin. */
  id: string;
  /** Label shown in the context menu. */
  title: string;
  /**
   * Relative path to an Android XML drawable inside the plugin folder. Raster images such as PNG,
   * JPEG, WebP, GIF, BMP, and SVG are rejected.
   */
  icon?: string;
  /** Explicit alias for `icon` when pointing at an XML drawable. */
  iconPath?: string;
  /** Lower values appear first. Defaults to 1000. */
  order?: number;
  /** Optional nested actions. Any depth is supported. */
  children?: AcsEditorContextMenuAction[];
  /** Id of an action declared in actions.json. */
  action?: string;
  /** Inline script action used when `action` is omitted. */
  pluginConfig?: AcsEditorContextMenuPluginConfig;
}

/** Optional metadata fields supported in a plugin's plugin.json manifest. */
interface AcsPluginManifest {
  name: string;
  displayName?: string;
  description?: string;
  version?: string;
  author?: string;
  /** Relative path to the plugin's icon image, for example "assets/icon.png". */
  icon?: string;
  /** Relative path to the plugin overview Markdown file. Defaults to README.md. */
  readme?: string;
  /**
   * Relative paths to packaged files that the installer marks owner-executable. Entries must stay
   * inside the plugin directory and cannot contain `..`, absolute paths, or backslashes.
   */
  executables?: string[];
  contributes?: {
    views?: {
      editorBottom?: Array<{ id: string; title?: string | null; entry: string }>;
      /** HTML tabs shown in the editor's navigation drawer. */
      editorDrawer?: Array<{
        id: string;
        /** Optional label shown in the rail. Set to null for icon-only tabs. */
        title?: string | null;
        entry: string;
        /**
         * Built-in rail icon name or a relative Android XML drawable path. Raster images are
         * rejected. Defaults to "extension".
         */
        icon?: string;
        /** Explicit alias for `icon` when pointing at an XML drawable. */
        iconPath?: string;
        /**
         * Optional host tint for `iconPath`. Use `"blend"` to replace the drawable color with the
         * same content color as built-in rail icons, so the icon follows theme and selection
         * changes.
         */
        iconFilter?: "blend";
        /**
         * Drawer rail position. Lower values appear first. Position 0 is reserved for the File
         * Tree. Values below 1 are clamped to 1. Ties are sorted by plugin id.
         */
        order?: number;
        /** Opens this tab when the editor starts, or evaluates a condition first. */
        autoOpen?: boolean | AcsAutoOpenCondition;
      }>;
      /** Modal HTML dialogs opened by the host. */
      editorDialog?: Array<{
        id: string;
        title?: string | null;
        entry: string;
        /** Opens this dialog when the editor starts, or evaluates a condition first. */
        autoOpen?: boolean | AcsAutoOpenCondition;
      }>;
    };
    /** Nested actions shown in the editor's text-selection context menu. */
    editorContextMenu?: AcsEditorContextMenuAction[];
    /** File icon themes available to acs.fileTree.setIconTheme(). */
    fileIconThemes?: AcsFileIconThemeContribution[];
  };
}

interface AcsFileIconThemeContribution {
  /** Unique theme id within this plugin. */
  id: string;
  name: string;
  /** Relative plugin asset paths. Each value must remain within the plugin directory. */
  icons: {
    defaultFile?: string;
    defaultFolder?: string;
    openFolder?: string;
    extensions?: Record<string, string>;
    fileNames?: Record<string, string>;
  };
}

declare const acs: AcsPluginApi;
declare let acsPlugin: AcsPluginDefinition;
