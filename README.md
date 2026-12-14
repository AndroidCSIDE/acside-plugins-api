# Android Code Studio Plugin API

This guide covers the Android Code Studio plugin API. Add actions with scripts and build custom editor views with web technologies.

## Supported languages, frameworks, and build tools

The host does not require TypeScript or any specific framework. It only needs the final
JavaScript, HTML, and CSS assets to be included in the plugin folder. Any language or toolchain
that produces those files can be used.

Action scripts:

- Plain JavaScript, TypeScript, Babel, SWC, CoffeeScript, ClojureScript, ReScript, Elm, and other
  languages that compile to JavaScript.
- Bundlers and build tools such as Vite, esbuild, webpack, Rollup, Parcel, Bun, and Deno.
- The generated script must define `acsPlugin.actions` and be referenced by
  `pluginConfig.script` in `actions.json`.
- Action scripts run in the plugin's JavaScript isolate, not in a browser. Browser-only APIs are
  not available there.

HTML editor views:

- Plain HTML/CSS/JavaScript.
- React, Preact, Vue, Svelte, SolidJS, Angular, Lit, Alpine.js, and other web UI frameworks.
- CSS toolchains such as Tailwind CSS, Sass, and PostCSS.
- Build the view as static client-side assets and include the output in the plugin folder. Do not
  rely on a development server at runtime.
- SSR-only output from frameworks such as Next.js, Nuxt, or SvelteKit is not directly usable.
  Export a static/client-side build instead.
- The `acs` bridge is injected into local plugin pages, so keep the view entry and its assets local
  and reference them with relative paths.

React Native and other native UI runtimes are not supported because they do not produce
browser-compatible HTML/CSS/JavaScript for an ACS editor view. Node.js server backends are also not
part of the plugin runtime; use `acs.terminal` or an MCP server when a plugin needs an external
process.

## Author guides

- [Create your first plugin](docs/getting-started.md): a step-by-step tutorial that builds a typed editor action and a custom drawer tab.
- [API reference](docs/api-reference.md): editor actions, project information, dialogs, IDE theme colors, terminal commands, language servers, formatters, and file-tree icon themes.
- [Plugin manifest reference](docs/manifest-reference.md): metadata, action declarations, custom views, drawer icon tinting, and icon themes.
- [Troubleshooting](docs/troubleshooting.md): common reasons actions, views, language servers, or icons do not appear.
- [Markdown Tools](examples/markdown-tools/README.md): a typed action, editor panel, and file icon theme.
- [ChatGPT Web](examples/chatgpt-web/README.md): a drawer tab that opens `chatgpt.com`.
- [Terminal Welcome](examples/terminal-welcome/README.md): an auto-opening dialog with a host-brokered install action.
- [Gemini MCP Agent](examples/gemini-mcp-agent/): a drawer chat view backed by a stdio MCP server.
- [Context Menu Lab](examples/context-menu-lab/README.md): XML icons, drawer ordering, and nested text-selection menus.
- [Code Runner](examples/code-runner/README.md): a Run gutter action for shell scripts using the terminal API.
- [Gradle API Tester](examples/gradle-api-tester/README.md): exercises `acs.gradle` against a real Gradle project.

Installable plugin projects live under [`plugins/`](plugins/). API and packager packages live under [`packages/`](packages/).

## Quick start

1. Create a plugin directory and add `plugin.json`, `actions.json`, and your action source. This guide uses `plugin.ts`, but any language or toolchain that emits JavaScript works.
2. Use the declarations in [`packages/plugin-api/index.d.ts`](packages/plugin-api/index.d.ts) to add types for the `acs` and `acsPlugin` globals. The npm package instructions apply after its first release.
3. Compile or bundle the action script with any JavaScript-producing toolchain. `pluginConfig.script` in `actions.json` must point to the generated script file.
4. Add an action declaration to `actions.json`, then package the plugin as an `.acp` with `@acside/acp-pack`.
5. Enable the plugin and try its action in the editor.

The [getting-started guide](docs/getting-started.md) walks through each step and includes complete files you can adapt.

## Package a plugin

Use the [`@acside/acp-pack`](packages/acp-pack/README.md) package to turn an author plugin folder into an installable `.acp` archive:

```sh
npx @acside/acp-pack ./my-plugin -o my-plugin.acp
```

The generated file starts with the 25-byte `ACSPluginBasedSystem-2.0` header and stores the plugin files under `meta/`. The packager validates `plugin.json`, declared executables, and `actions.json` by default. See the [packager README](packages/acp-pack/README.md) for options and the programmatic API.

## Repository layout

- `docs/` contains the author guides and full API and manifest references.
- `packages/` contains reusable npm packages: `@acside/plugin-api` and `@acside/acp-pack`.
- `examples/` contains focused, installable sample plugins grouped by descriptive directory names.
- `plugins/` contains maintained plugin integrations and utilities.
- `acs-plugin-api.d.ts` forwards in-repository typed projects to the package declarations.

## Author workflow

Install the workspace dependencies and compile the examples:

```sh
npm install
npm run build
npm run build:code-runner
```

The standard build emits `examples/markdown-tools/plugin.js`. Code Runner has a separate compiler
configuration and emits `examples/code-runner/plugin.js`. Package it with:

```sh
npm run pack:code-runner
```

For new plugins, copy `packages/plugin-api/index.d.ts` into the plugin project until
`@acside/plugin-api` is released. Then install it as a development dependency. Install
`@acside/acp-pack` to package the plugin. See the
[getting-started guide](docs/getting-started.md), [API reference](docs/api-reference.md),
[manifest reference](docs/manifest-reference.md), and [troubleshooting guide](docs/troubleshooting.md).

Browse the [examples](examples/README.md) for runnable API demonstrations and [maintained plugins](plugins/README.md)
for installable integrations.
