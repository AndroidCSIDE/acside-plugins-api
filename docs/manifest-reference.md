# Plugin manifest reference

An installed plugin folder contains `plugin.json`. Action plugins also include `actions.json` and the compiled script referenced by each action. Contribution entry points and icon assets use paths relative to the plugin folder.

## `plugin.json` metadata

```json
{
  "name": "sample-plugin",
  "displayName": "Sample Plugin",
  "description": "A short summary shown to users",
  "version": "1.0.0",
  "author": "Plugin Author",
  "icon": "assets/plugin-icon.png",
  "readme": "README.md",
  "executables": ["bin/tool"],
  "contributes": {}
}
```

| Field | Required | Description |
|---|---|---|
| `name` | Yes | Stable plugin ID. Use lowercase letters, digits, dots, hyphens, or underscores. |
| `displayName` | No | Human-readable name. |
| `description` | No | Short marketplace/list description. |
| `version` | No | Plugin version string. |
| `author` | No | Author or maintainer name. |
| `icon` | No | Relative path to the plugin's marketplace/list icon. Supports raster images (PNG, JPEG, WebP) and self-contained Android XML drawables. |
| `readme` | No | Relative path to the overview Markdown file. Defaults to `README.md`. |
| `executables` | No | Relative paths to packaged files that the installer marks owner-executable. |
| `contributes` | No | Object containing views and file icon themes. |

`executables` entries must be non-empty relative paths inside the plugin folder. They cannot contain `.` or `..` segments, backslashes, absolute paths, or null bytes. Invalid entries make installation fail.

The installer applies the executable bit after extraction. If it cannot mark a declared file executable, installation fails and removes the partial install. Use this field for native helpers, language servers, and scripts shipped inside the plugin. A plugin can also call `acs.fs.setExecutable()` for files it downloads into `plugin:` or `data:`.

### Packaged files, updates, and uninstall

- Use [`@acside/acp-pack`](../packages/acp-pack/README.md) to build an installable `.acp` from an author plugin folder. The 2.0 archive starts with the `ACSPluginBasedSystem-2.0` header and stores files under `meta/`.
- The install directory returned by `acs.plugin.getInfo().path` contains the extracted package. It is replaced on update, so treat it as read-only and do not store user data there.
- The persistent data directory returned by `dataPath` survives updates. Create and access it through `acs.fs` with the `data:` prefix. The absolute `dataPath` is convenient for terminal working directories and executable paths.
- Uninstalling a plugin deletes both the install directory and the persistent data directory, plus saved terminal and filesystem approval rules.
- Plugin packages are loaded into memory before extraction and have no separate declared size limit. Keep packages small. Very large binaries increase install memory use and install time.
- Executables are supported only from app-private plugin and data directories. `chmod` behavior depends on the device filesystem. ACS uses `File.setExecutable()` and does not verify that the underlying volume permits execution until the process is started.

## `actions.json`

Action definitions are stored in a root-level `actions.json` file:

```json
{
  "version": 1,
  "actions": [
    {
      "id": "sample-plugin.sayHello",
      "type": "plugin_action",
      "title": "Say hello",
      "description": "Shows a greeting",
      "iconName": "Message",
      "showIn": ["editor_toolbar"],
      "editorConfig": {
        "showAsAction": "if_room",
        "showWhen": "file_open"
      },
      "pluginConfig": {
        "runtime": "javascript",
        "script": "plugin.js",
        "function": "sayHello",
        "arguments": []
      }
    }
  ]
}
```

A top-level `actions.json` entry can also be a nested context-menu submenu:

```json
{
  "id": "sample-plugin.tools",
  "title": "Tools",
  "iconPath": "icons/tools.xml",
  "order": 10,
  "children": [
    {
      "id": "tool1",
      "title": "Tool 1",
      "iconPath": "icons/tool1.xml",
      "action": "sample-plugin.tool1"
    }
  ]
}
```

Entries with `children` are skipped by the flat action loader and parsed as context-menu submenus. Child nodes use the same `id`, `title`, `icon`/`iconPath`, `order`, `children`, `action`, and `pluginConfig` fields described in [Editor context menu](#editor-context-menu).

Action fields:

- `id`, `title`, `description`, and `iconName` describe the action.
- `type` must be `plugin_action` for script-backed actions.
- `showIn` accepts `main_screen`, `editor_toolbar`, `editor_menu`, `context_menu`, `no_where`, `all`, `onEditorActivityLaunched`, or `onSuccessfulProjectSync`. Use the first four for user-invoked commands. `editor_menu` and `context_menu` actions appear in the editor's text-selection context menu. Lifecycle locations run automatically.
- `iconPath` optionally points to a relative Android XML drawable inside the plugin folder. It replaces `iconName` in the editor context menu. Raster images such as PNG, JPEG, WebP, GIF, BMP, and SVG are rejected.
- `order` optionally sets the context-menu position. Lower values appear first and the default is `1000`.
- `editorConfig.showAsAction` accepts `always`, `if_room`, or `never`.
- `editorConfig.showWhen` accepts `always`, `file_open`, `has_changes`, `can_undo`, `can_redo`, or `building`.
- `editorConfig.tint` optionally accepts a 6- or 8-digit hexadecimal color, with or without `#`.
- `isEnabled` optionally enables/disables the action and defaults to `true`.
- `priority` optionally sets sorting priority and defaults to `50`.
- `pluginConfig.runtime` must be `javascript`.
- `pluginConfig.script` is a relative path to the compiled or bundled JavaScript file. The host does not require TypeScript; any language or build tool that emits JavaScript works.
- `pluginConfig.function` is the name of a function in `acsPlugin.actions`.
- `pluginConfig.arguments` is an optional JSON array passed as the first action argument.

Supported `iconName` values are `Add`, `FolderOpen`, `Build`, `Terminal`, `Code`, `Settings`, `Preview`, `Search`, `Save`, `Undo`, `Redo`, `PlayArrow`, `Run`, `Stop`, `Sync`, `Refresh`, `Delete`, `Edit`, `Share`, `Star`, `Favorite`, `Info`, `Warning`, `Error`, `Check`, `Close`, `Menu`, `MoreVert`, `ArrowBack`, `ArrowForward`, `Message`, `Notifications`, `Email`, `Send`, `Extension`, and `Plugin`. Unknown names use the default extension icon.

## Editor context menu

Plugins can add nested actions to the editor's text-selection menu (the menu that contains Copy, Paste, Cut, and Select all). Declare them under `contributes.editorContextMenu`:

```json
{
  "contributes": {
    "editorContextMenu": [
      {
        "id": "tools",
        "title": "Tools",
        "icon": "icons/tools.xml",
        "order": 10,
        "children": [
          {
            "id": "tool1",
            "title": "Tool 1",
            "icon": "icons/tool1.xml",
            "action": "sample-plugin.tool1"
          },
          {
            "id": "more",
            "title": "More tools",
            "children": [
              {
                "id": "tool2",
                "title": "Tool 2",
                "pluginConfig": {
                  "runtime": "javascript",
                  "script": "plugin.js",
                  "function": "tool2",
                  "arguments": []
                }
              }
            ]
          }
        ]
      }
    ]
  }
}
```

- `id` must be unique within the plugin. `title` is shown in the menu.
- `children` turns a node into a submenu. Nesting is recursive and has no fixed depth limit. The loader applies a safety budget for malformed or oversized manifests.
- A node without `children` must have either `action` (the full id of an action declared in `actions.json`, or a local id in the same plugin) or an inline `pluginConfig`.
- `icon` or `iconPath` optionally points to a relative Android XML drawable inside the plugin folder. Any XML drawable root is accepted, including `vector`, `shape`, `selector`, `layer-list`, and `ripple`. PNG, JPEG, WebP, GIF, BMP, SVG, and XML `bitmap` or `animation-list` drawables are rejected. Keep the icon self-contained. Plugin-local `@drawable` references are not resolved. Invalid icons fall back to the default extension icon.
- `order` controls the initial position. Lower values appear first and the default is `1000`.
- Actions declared in `actions.json` with `showIn` containing `context_menu`, `editor_menu`, or `all` also appear in this menu as top-level actions. Those actions can use `iconPath` for an XML drawable.
- A top-level `actions.json` entry can declare `children` and use the same nested node schema. The flat action loader skips those entries, and the context-menu loader adds the submenu. Child ids are namespaced under the parent id.
- Plugin actions are sorted by `order`, then plugin id, then title. Built-in editor actions keep their existing order.

See [`Context Menu Lab`](../examples/context-menu-lab/README.md) for a working drawer and nested context-menu sample.

## Custom editor views

Declare HTML views under `contributes.views`:

```json
{
  "contributes": {
    "views": {
      "editorBottom": [
        { "id": "preview", "title": "Preview", "entry": "ui/preview.html" }
      ],
      "editorDrawer": [
        {
          "id": "outline",
          "title": null,
          "entry": "ui/outline.html",
          "icon": "icons/outline.xml",
          "iconFilter": "blend",
          "order": 2
        }
      ],
      "editorDialog": [
        {
          "id": "welcome",
          "title": "Welcome",
          "entry": "ui/welcome.html",
          "autoOpen": {
            "when": "(async () => { const r = await acs.terminal.resolve('wget'); return !r.available; })()"
          }
        }
      ]
    }
  }
}
```

- `editorBottom` places the view in the editor's bottom sheet.
- `editorDrawer` adds a tab to the editor drawer navigation rail.
- `editorDialog` shows the view in a modal dialog.
- `id` must be unique among the plugin's views. `title` is shown to the user and may be `null` for icon-only drawer tabs.
- `entry` points to a local HTML file in the plugin folder. It can be hand-written or generated by any web framework or build tool. React, Preact, Vue, Svelte, SolidJS, Angular, Lit, Alpine.js, Tailwind CSS, Sass, PostCSS, and similar tools work when built to static client-side assets. SSR-only output is not usable. Keep generated assets inside the plugin folder and reference them with relative paths.
- `icon` is available for drawer views and defaults to `extension`. It accepts a built-in name (`extension`, `folder`, `files`, `code`, `terminal`, `settings`, `search`, `description`, `document`, `bug`, `debug`, or `home`) or a relative XML drawable path such as `icons/outline.xml`. `iconPath` is an alias for the drawable path. Only XML drawables are accepted. PNG, JPEG, WebP, GIF, BMP, SVG, and XML `bitmap` or `animation-list` drawables are rejected. Keep the icon self-contained. Plugin-local `@drawable` references are not resolved. Invalid icons fall back to the extension icon.
- `iconFilter` is available for drawer views that use an XML drawable. Set it to `"blend"` to tint the drawable with the same content color as the built-in rail icons. The icon then follows theme changes and the selected or unselected rail state. Any other value leaves the drawable's own colors unchanged.
- `order` is available for drawer views. Lower values appear first and position `0` is reserved for the static File Tree. Values below `1` are clamped to `1`. When a plugin requests an occupied position, that position and the tabs after it move down. Ties are sorted by plugin id. A view without `order` is appended after the built-in tabs.
- `autoOpen` is available for drawer and dialog views. It defaults to `false`. Set it to `true` to open the view unconditionally, or use `{ "when": "expression" }` to evaluate a condition first.

ACS evaluates the expression in the plugin's action environment with the full `acs` API. It is not a separate sandbox. It can call any API available to the plugin, subject to the normal approval dialogs. A truthy result opens the view. If evaluation throws or the runtime is unavailable, ACS opens the view. The expression limit is 8,192 characters.

For a drawer view, ACS selects and opens the tab. For a dialog view, it opens the modal. Use `autoOpen` when the view should open only if a condition is met.

See [`Context Menu Lab`](../examples/context-menu-lab/README.md) for a drawer tab with an XML icon, a custom `order`, and nested context-menu actions.

Load local styles, scripts, and images from the HTML page. The `acs` bridge is available there. Label controls for accessibility, add alternative text to meaningful images, and show status messages for asynchronous operations.

Plugin pages can navigate from a local page to HTTP and HTTPS websites. Only the local page receives the ACS bridge. External websites do not.

Browser popups open in a separate in-app window. This supports common sign-in flows. Android Back moves through that window's page history and closes it when there is no previous page. Embedded sites can still require a specific browser or sign-in method.

HTML views inherit the app's network access. There is no `permissions.network` manifest field. The page origin is `https://appassets.androidplatform.net`, so cross-origin HTTP requests follow normal WebView CORS rules. Action scripts do not have browser networking APIs. Use `acs.terminal.run()` or `acs.terminal.spawn()` instead.

## File icon themes

Contribute one or more themes under `contributes.fileIconThemes`:

```json
{
  "contributes": {
    "fileIconThemes": [
      {
        "id": "sample",
        "name": "Sample Icons",
        "icons": {
          "defaultFile": "icons/file.svg",
          "defaultFolder": "icons/folder.svg",
          "openFolder": "icons/folder-open.svg",
          "extensions": {
            "mylang": "icons/mylang.svg",
            ".sample": "icons/sample.svg"
          },
          "fileNames": {
            "Dockerfile": "icons/docker.svg",
            "readme.md": "icons/readme.svg"
          }
        }
      }
    ]
  }
}
```

- `id` is unique within this plugin. ACS returns a fully qualified theme ID from `acs.fileTree.getIconThemes()`. Use that returned ID when selecting it.
- `name` is displayed in the icon-theme selector UI provided by your plugin.
- `icons` can define `defaultFile`, `defaultFolder`, `openFolder`, extension mappings, and exact filename mappings.
- Extension keys can include or omit a leading dot. Matching is case-insensitive.
- Exact filename keys are case-insensitive and take priority over extension matching.
- Every icon value is a relative asset path inside the plugin folder. Paths cannot use `..` to escape the folder.
- Supported icon assets are SVG, PNG, JPEG, WebP, BMP, and Android drawable XML resources that the file tree can load.
- Only enabled plugins contribute themes. Call `acs.fileTree.setIconTheme(null)` to restore the built-in icon set.

The API can list and select themes, but does not add a built-in theme-picker screen. Add a selector to your own HTML view if you want users to choose among available themes.

## Project templates

Add a `templates.json` file next to `plugin.json` to contribute entries to the New Project template picker. Enabled plugins are loaded when the IDE starts and whenever plugin contributions are refreshed.

```json
{
  "version": 1,
  "templates": [
    {
      "displayName": "Custom Project",
      "description": "Creates a project for any language or toolchain",
      "templateType": "project",
      "icon": "icon.png",
      "wizard": {
        "fields": [
          {
            "id": "projectKind",
            "label": "Project kind",
            "kind": "choice",
            "choices": ["Application", "Library"],
            "defaultValue": "Application"
          },
          {
            "id": "addTests",
            "label": "Add tests",
            "kind": "boolean",
            "defaultValue": "true"
          },
          {
            "id": "toolchain",
            "label": "Toolchain",
            "kind": "text",
            "defaultValue": "system"
          }
        ]
      },
      "pluginConfig": {
        "runtime": "javascript",
        "script": "plugin.js",
        "function": "createProject"
      }
    }
  ]
}
```

- `displayName` is shown in the template picker.
- `description` is optional metadata for your plugin documentation and UI.
- `templateType` is `project`, `activity`, `fragment`, `compose`, or `other`.
- `icon` is an optional relative path inside the plugin folder. Raster images are decoded for the picker.
- `wizard` is optional. When present, the template controls the options page instead of showing the built-in Android fields. Project name and save location are always shown.
- `wizard.fields` is an ordered list of custom fields. Each field has an `id`, a `label`, and a `kind`.
- Field `kind` is `text`, `choice` (also accepted as `select`), or `boolean` (also accepted as `switch`). Choice fields require a non-empty `choices` array.
- `defaultValue` is optional. Boolean values are passed to the template function as the strings `"true"` and `"false"`.
- `showPackageName`, `showLanguage`, `showMinSdk`, and `showUseKts` can be set to `true` inside `wizard` when the template also needs the corresponding built-in Android field. They default to `false` when `wizard` is present.
- `pluginConfig.runtime` is `javascript` for script templates. The default is `dex` for native templates.
- `pluginConfig.script` is a relative path to the compiled script file. It must stay inside the plugin folder.
- `pluginConfig.function` is the function in `acsPlugin.actions` to run. It defaults to `create`.

A script template function receives the project options and the plugin API:

```ts
acsPlugin = {
  actions: {
    createProject: async (options: AcsProjectTemplateOptions, api) => {
      const kind = options.customFields.projectKind ?? "Application";
      const toolchain = options.customFields.toolchain ?? "system";

      await api.templates.mkdirs("src");
      await api.templates.writeFile(
        "README.md",
        `# ${options.projectName}\n\nKind: ${kind}\nToolchain: ${toolchain}\n`,
      );

      if (options.customFields.addTests === "true") {
        await api.templates.mkdirs("tests");
      }
    },
  },
};
```

The function runs when the user selects the template and confirms the project options. It receives `projectDir`, `saveLocation`, `projectName`, `packageId`, `minSdk`, `useKts`, `languageType`, and `customFields`. Use `acs.templates.writeFile()` and `acs.templates.mkdirs()` for project files. These helpers work for any project layout; `createStandardStructure()` is only an optional convenience for Android projects. The host creates missing directories and rejects paths outside the new project. See the [API reference](api-reference.md#project-template-api) for the template methods.

Native templates keep the existing `pluginConfig` shape with `pluginPath`, `className`, and `methodName`.
