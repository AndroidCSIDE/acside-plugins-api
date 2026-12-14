# Markdown Tools

This sample adds Markdown actions and a custom editor panel.

To make your own plugin, start with [`../../docs/getting-started.md`](../../docs/getting-started.md). The [API reference](../../docs/api-reference.md) and [manifest reference](../../docs/manifest-reference.md) cover the full contracts.

## Features

- Format selected text as bold.
- Open the Markdown Tools panel from the editor bottom sheet.
- Open the Project tab from the editor drawer to inspect project properties and select the sample file icon theme.
- Request `git status --short` through the terminal approval host. ACS shows the exact command before anything starts, and the plugin reports the exit code and output in a dialog.

From the SDK directory, run `npm install` and `npm run build`. This emits `examples/markdown-tools/plugin.js`, which is referenced by `examples/markdown-tools/actions.json`.
