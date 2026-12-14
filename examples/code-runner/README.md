# Code Runner

A sample plugin that exercises the editor gutter action API and the terminal API.

When a shell script (`.sh`) is active, Code Runner scans the document for the first
`main` function definition and places a Run icon in the line-number gutter next
to it. Tapping the icon runs the script with `bash` (or `sh` when `bash` is not
available) through `acs.terminal.run()`.

## What it demonstrates

- `acs.editor.createGutterAction()` with a built-in `Run` icon
- `setLine()` to move or hide the icon as the document changes
- `onDidChangeActiveFile()` and `onDidChangeText()` subscriptions
- `acs.terminal.resolve()` for shell selection
- `acs.terminal.run()` with the script path and its directory as `cwd`
- `acs.ui.onDidChangeTheme()` to apply the IDE color tokens to the terminal view
- `acs.ui.showDialog()` for captured output and errors

## Test script

Create a file named `hello.sh` in your project:

```sh
#!/usr/bin/env bash

main() {
  echo "Hello from Code Runner"
  echo "Working directory: $(pwd)"
}

main "$@"
```

Open `hello.sh`, wait for the Run icon to appear next to `main()`, and tap it.
Save the file first: Code Runner asks the terminal to execute the on-disk script,
so unsaved edits are not included. The first run shows the terminal approval
dialog. Allow the command to run. The captured output appears in a Code Runner
dialog. Runs are stopped after two minutes.

The icon moves when you insert or delete lines above `main()`. It disappears when
`main()` is removed and comes back when the definition is restored. Files that do
not end in `.sh` are ignored.

## Build

```sh
cd acside-plugins-api
npm run build:code-runner
npm run pack:code-runner
```

Install `code-runner.acp` from the Plugins screen in ACS.
After enabling the plugin, reopen the editor screen so its lifecycle action can
load the gutter integration.
