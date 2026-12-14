# Create your first ACS plugin

This tutorial builds a plugin with a typed editor action and an HTML tab in the editor drawer.

## 1. Create the project

Create a directory named `hello-acs` with this layout:

```text
hello-acs/
├── acs-plugin-api.d.ts
├── actions.json
├── package.json
├── plugin.json
├── plugin.ts
├── tsconfig.json
└── ui/
    ├── project.html
    └── project.js
```

The declaration file provides types for the global `acs` host API and `acsPlugin` entry object. It adds no runtime code. Until the npm package is released, copy [`packages/plugin-api/index.d.ts`](../packages/plugin-api/index.d.ts) into `hello-acs/acs-plugin-api.d.ts`.

Include the copied file in `tsconfig.json`'s `files` list:

```json
"files": ["acs-plugin-api.d.ts", "plugin.ts"]
```

After `@acside/plugin-api` is released, install it with `npm install --save-dev @acside/plugin-api` and replace the copied declaration with `"types": ["@acside/plugin-api"]` in `compilerOptions`.

## 2. Add plugin metadata

Create `plugin.json`:

```json
{
  "name": "hello-acs",
  "displayName": "Hello ACS",
  "description": "A first Android Code Studio plugin",
  "version": "1.0.0",
  "author": "Your Name",
  "readme": "README.md",
  "contributes": {
    "views": {
      "editorDrawer": [
        {
          "id": "project-info",
          "title": "Project Info",
          "entry": "ui/project.html",
          "icon": "code"
        }
      ]
    }
  }
}
```

Use a stable, lowercase `name` for the plugin ID. Keep contribution IDs unique within the plugin. The `entry` path is relative to the plugin directory. See the [manifest reference](manifest-reference.md) for all supported fields.

## 3. Declare an editor action

Create `actions.json`:

```json
{
  "version": 1,
  "actions": [
    {
      "id": "hello-acs.wrapSelection",
      "type": "plugin_action",
      "title": "Wrap selection in brackets",
      "description": "Adds brackets around the selected text",
      "iconName": "Code",
      "showIn": ["editor_toolbar"],
      "editorConfig": {
        "showAsAction": "if_room"
      },
      "pluginConfig": {
        "runtime": "javascript",
        "script": "plugin.js",
        "function": "wrapSelection"
      }
    }
  ]
}
```

The `script` path points to the compiled script, not the typed source. The `function` value must match a function under `acsPlugin.actions` in that script.

## 4. Implement the action in TypeScript

Create `plugin.ts`:

```ts
acsPlugin = {
  actions: {
    wrapSelection: async (_arguments, api) => {
      const selectedText = await api.editor.getSelectedText();
      if (selectedText === null) {
        await api.ui.showDialog("Nothing selected", "Select text in the editor first.");
        return;
      }

      await api.editor.deleteSelection();
      await api.editor.insertText(`[${selectedText}]`);
    },
  },
};
```

Action handlers receive the configured `arguments` value (an empty array when omitted), the `AcsPluginApi` object, and a context containing `pluginId` and `actionId`. Host API methods return promises, so use `await` and handle errors where appropriate. See the [API reference](api-reference.md#editor-api) for all editor methods.

## 5. Configure TypeScript

Create `package.json`:

```json
{
  "name": "hello-acs",
  "private": true,
  "scripts": {
    "build": "tsc -p tsconfig.json"
  },
  "devDependencies": {
    "typescript": "6.0.3"
  }
}
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "none",
    "rootDir": ".",
    "outFile": "plugin.js",
    "strict": true,
    "skipLibCheck": true,
    "noEmitOnError": true,
    "types": []
  },
  "files": ["acs-plugin-api.d.ts", "plugin.ts"]
}
```

Install the compiler and build:

```sh
npm install
npm run build
```

This creates `plugin.js`, which matches the `script` path in `actions.json`.

> **Using another language or build tool:** TypeScript is only one option. The runtime executes the
> JavaScript file referenced by `pluginConfig.script`; it does not care which compiler or bundler
> produced it. Plain JavaScript, Babel, SWC, CoffeeScript, ClojureScript, ReScript, Elm, Vite,
> esbuild, webpack, Rollup, Parcel, Bun, Deno, and similar toolchains work as long as the output is
> a local JavaScript file that defines `acsPlugin.actions`. Action scripts run in a JavaScript
> isolate, not a browser, so browser-only APIs are not available there.

## 6. Build the custom drawer tab

Create `ui/project.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Project Info</title>
    <style>
      body { font: 16px sans-serif; margin: 16px; }
      pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    </style>
  </head>
  <body>
    <h1 id="project-name">Loading project…</h1>
    <pre id="project-details" role="status" aria-live="polite"></pre>
    <script src="./project.js"></script>
  </body>
</html>
```

Create `ui/project.js`:

```js
async function showProject() {
  const heading = document.getElementById("project-name");
  const details = document.getElementById("project-details");

  try {
    const project = await acs.project.getInfo();
    heading.textContent = project.name || "No project open";
    details.textContent = JSON.stringify(project, null, 2);
  } catch (error) {
    heading.textContent = "Could not read project information";
    details.textContent = String(error);
  }
}

showProject();
```

ACS renders the declared page inside the editor drawer and injects the `acs` bridge into it. Views declared under `editorBottom` get the same bridge. Keep HTML, styles, scripts, and images in the plugin folder and reference them with relative paths. Use `acs.ui.getTheme()` or `acs.ui.onDidChangeTheme()` to match the active IDE theme. The returned theme includes `colors`, a set of Material 3 tokens such as `background`, `surface`, `primary`, and `onPrimary`, so the view can use the same palette as the IDE.

This example uses plain HTML and JavaScript. React, Preact, Vue, Svelte, SolidJS, Angular, Lit, Alpine.js, Tailwind CSS, Sass, PostCSS, and other web toolchains can also be used if you build them to static client-side assets and include the output in the plugin folder. SSR-only builds are not usable; export a static/client-side build instead. React Native and other native UI runtimes are not supported.

## 7. Build and try the plugin

1. Run `npm run build` and resolve any TypeScript errors.
2. Include the generated `plugin.js`, both JSON files, web assets, README, and icons in the plugin package.
3. Package the plugin as an ACS `.acp` archive:

   ```sh
   npx @acside/acp-pack . -o hello-acs.acp
   ```

   The packager writes the `ACSPluginBasedSystem-2.0` header and stores the plugin files under `meta/`. In ACS, open the Plugins screen, tap the add button, and select the `.acp` file. If the plugin is published in a repository, install it from the marketplace instead.
4. Enable **Hello ACS** in the Plugins screen if it is not enabled automatically.
5. Open a project and a text file. Run **Wrap selection in brackets** from the editor toolbar.
6. Open the editor drawer and select **Project Info**. Confirm that the project name and path appear.

The runtime reloads changed scripts the next time an action runs. Drawer views and icon themes refresh when you refresh the plugin list or enable or disable a plugin. Use `@acside/acp-pack` to create an `.acp` file for local installation or marketplace distribution.

## 8. Explore other features

- Read active project paths and capabilities with `acs.project.getInfo()`.
- Run a command through the approval host with `acs.terminal.run()`. See [Terminal API](api-reference.md#terminal-api).
- Register an installed language server with `acs.lsp.registerServer()` from an action.
- Contribute and select file-tree icon themes through `plugin.json` and `acs.fileTree`.
- Add a bottom-sheet editor view with `contributes.views.editorBottom`.

See the [API reference](api-reference.md) and [manifest reference](manifest-reference.md) for the complete contracts and examples.
