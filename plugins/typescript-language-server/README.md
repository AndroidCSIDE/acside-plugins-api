# Web Language Servers

Adds completion, diagnostics, hover documentation, and navigation for TypeScript, JavaScript, and HTML in ACSIDE.

## Requirements

- ACSIDE with plugin support.
- Node.js and npm. The setup dialog installs them through the environment package manager when they are missing.

## Installation

1. Enable the plugin.
2. Open the setup dialog when it appears.
3. Select **Install** and approve the package manager and npm commands.

The installer adds `typescript`, `typescript-language-server` and `vscode-langservers-extracted` to the plugin data directory and registers the servers for:

- TypeScript: `.ts`, `.tsx`, `.mts`, `.cts`
- JavaScript: `.js`, `.jsx`, `.mjs`, `.cjs`
- HTML: `.html`, `.htm`

HTML support includes embedded `<script>` and `<style>` blocks, so plugin views with inline JavaScript and CSS get completion, diagnostics and formatting without moving code into separate files.

Installed files live in the plugin data directory and survive plugin updates. Uninstalling the plugin removes them.

## Notes

All package installation and npm commands use the normal ACSIDE approval flow. Review each command before allowing it.
