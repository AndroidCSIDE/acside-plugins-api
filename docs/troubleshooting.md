# Troubleshooting

Check that the plugin is installed and enabled in ACS before debugging individual contributions.

## TypeScript cannot find `acs` or `acsPlugin`

- Confirm `acs-plugin-api.d.ts` is copied into the project and listed in `tsconfig.json`'s `files` list. Until the npm package is released, use `packages/plugin-api/index.d.ts` as the source file.
- After the package is released, install `@acside/plugin-api` and add it to `compilerOptions.types`, or add `/// <reference types="@acside/plugin-api" />` to a TypeScript source file.
- Confirm the names use the declared casing: `acs` and `acsPlugin`.

## The action does not appear

- Confirm the plugin is enabled.
- Check that `actions.json` is valid JSON and contains a top-level `actions` array.
- Set `type` to `plugin_action` and `pluginConfig.runtime` to `javascript`.
- Make sure `pluginConfig.script` points to the generated `.js` file and that this file is included in the plugin package.
- Make sure `pluginConfig.function` exactly matches the key under `acsPlugin.actions`.
- Check `showIn` and `editorConfig.showWhen`. An action can be configured for another screen or hidden until a condition is met.
- Rebuild after changing the typed source. Make sure the generated `.js` file is current.

## The editor action runs but does not change text

- Check that the editor has focus and contains the expected selection or document.
- Read `getSelectedText()` and handle `null` before deleting or inserting text.
- Await editor API calls in order. For example, await `deleteSelection()` before `insertText()`.
- Catch rejected promises and display a useful message during development.

## A custom tab is missing or blank

- Confirm the contribution is under `contributes.views.editorDrawer` or `editorBottom`, matching where you expect it to appear.
- Check that the `entry` path is relative to the plugin root and that the HTML file is included in the package.
- Load local styles, scripts, and images using paths relative to the HTML file.
- Check the ACS app log for plugin WebView or bridge errors.
- Confirm the Android System WebView is current enough to support the plugin view host bridge.
- The ACS bridge is not available after the view navigates to an external website.
- ACS displays browser popups in an in-app window, but some websites still require a supported browser or app for sign-in.
- Plugin pages can use alert, confirm, and prompt dialogs, file inputs, and fullscreen web content. Android Back navigates web history while a plugin tab is selected.

## A language server does not start

- Register it from an action while an editor workspace is open.
- Make sure the executable is installed in the environment ACS can access and is executable. For packaged binaries, list them in the manifest's `executables` array or call `acs.fs.setExecutable()` after installation.
- Provide `languageId` and at least one matching file extension. `args` is optional. Use the server's actual option names, for example `["--communication", "stdio"]` for EmmyLua or `["--stdio"]` for many other servers.
- A relative `command` is resolved from the plugin install directory. `${pluginDir}` and `${pluginDataDir}` are expanded, so prefer `acs.plugin.getInfo()` over hardcoded paths.
- Confirm no built-in server or other plugin already owns that language ID.
- Call `isServerRunning(languageId)` after registration and inspect the ACS log for process or initialization errors.

## A file icon theme is missing or has no effect

- Confirm the plugin that contributes the theme is enabled.
- Call `getIconThemes()` and select the returned theme ID. A theme's local manifest ID is qualified with its plugin ID at runtime.
- Use valid relative asset paths that remain inside the plugin folder.
- Check the file extension or exact filename mapping. Exact filename keys take priority over extension keys.
- Use an icon format supported by the file tree: SVG, PNG, JPEG, WebP, BMP, or loadable Android drawable XML.
- Pass `null` to `setIconTheme()` to restore the built-in icons.

## The `.acp` file fails to install

- Build the package with `@acside/acp-pack` instead of zipping the folder by hand.
- The first 25 bytes must be `ACSPluginBasedSystem-2.0\n`, followed by a ZIP archive whose entries are under `meta/`.
- Confirm `meta/plugin.json` exists and its `name` matches the plugin ID you expect.
- Legacy `ACSPluginBasedSystem-1.0` encrypted packages are still accepted. Mixing a 2.0 header with an encrypted payload, or a 1.0 header with a plain ZIP, fails with an invalid payload error.
