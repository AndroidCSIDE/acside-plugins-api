# Terminal Welcome

This sample contributes an editor dialog view that opens automatically when the editor starts and `wget` is not available. The view is a self-contained web page with a welcome screen, an **Install wget** button, and a terminal panel that shows the request state, elapsed time, and the captured command output.

## What it demonstrates

- An editor dialog view declared with a conditional `autoOpen` expression that checks `wget` before the host opens the dialog.
- A non-executing `acs.terminal.resolve("wget")` check that skips the install approval dialog when `wget` is already present.
- A host-brokered command request through `acs.terminal.run`.
- The ACS approval dialog for a package manager command when the install is needed.
- A terminal-style result panel with exit code, duration, timeout state, and truncated-output state.
- Session-scoped denial behavior. Run the same request again and select **Deny this command for this session** to confirm that the next matching request is rejected without a dialog.

## Install

Package this folder with the ACS plugin packager. Install the plugin in ACS and enable **Terminal Welcome** in the Plugins screen. Open a project and enter the editor. The **Welcome** dialog opens automatically when `wget` is not available.

The button submits:

```text
pkg install -y wget
```

The plugin first calls `acs.terminal.resolve("wget")`. If `wget` is available, it does not submit an install request or show an approval dialog.

If `wget` is missing, ACS resolves `pkg` from its `PATH` and shows an approval dialog with the executable, arguments, and working directory. The command starts only after you select **Run once**. **Deny** and cancellation start nothing.

## Terminal panel

The terminal panel shows:

- The exact command and working directory.
- An approval and run status.
- Elapsed time while the command is running.
- The captured standard output and standard error when the command completes.
- The exit code, duration, timeout state, and truncated-output state.

The terminal API returns captured output after the command finishes. The panel shows progress while the command runs and displays the output when the result arrives.

## Requirements

- ACS with the plugin terminal host enabled.
