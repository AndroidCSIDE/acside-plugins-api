# @acside/acp-pack

Package an ACS author plugin folder into a `.acp` archive.

The produced archive uses the **ACSPluginBasedSystem-2.0** source format:

```text
ACSPluginBasedSystem-2.0\n
<plain ZIP archive>
```

The ZIP contains the plugin files under `meta/`, so `plugin.json` is stored as
`meta/plugin.json`. This format supports script plugins, HTML views, and assets. The ACS installer
also accepts the encrypted `ACSPluginBasedSystem-1.0` format.

## Install

```sh
npm install --save-dev @acside/acp-pack
```

Or run it directly:

```sh
npx @acside/acp-pack ./my-plugin
```

## Usage

```sh
acp-pack <plugin-dir> [options]
```

| Option | Description |
|---|---|
| `-o, --out <file>` | Output path. Defaults to `<plugin-name>.acp` in the current directory. |
| `--no-validate` | Skip manifest and `actions.json` validation. |
| `-h, --help` | Show help. |
| `-v, --version` | Show the package version. |

Example:

```sh
cd acside-plugins-api/examples/context-menu-lab
npx @acside/acp-pack . -o context-menu-lab.acp
```

Output:

```text
Packed Context Menu Lab v1.0.0
  header: ACSPluginBasedSystem-2.0
  files:  12
  size:   6.4 KiB
  output: /path/to/context-menu-lab.acp
```

## What is packaged

Everything inside the plugin directory is included, except:

- `.git`, `.gradle`, `.idea`, `.vscode`, and `node_modules`
- `.DS_Store`, `Thumbs.db`, and existing `.acp` files
- symbolic links and non-regular files (reported as warnings)

The archive always contains `meta/plugin.json`. Keep generated JavaScript, HTML, CSS, icons,
README files, and any declared executables in the plugin directory before packing.

## Validation

By default the packager checks:

- `plugin.json` exists and is valid JSON
- `plugin.json.name` is a valid ACS plugin ID
- every entry in `executables` is a safe relative path that exists
- `actions.json`, when present, is valid JSON with an `actions` array
- action `pluginConfig.script` and `iconPath` files exist (reported as warnings)

Use `--no-validate` only when you intentionally ship a package that is completed later in the
install process.

## Programmatic API

```js
import { ACP_HEADER, packPlugin } from "@acside/acp-pack";

const result = await packPlugin({
  pluginDir: "./my-plugin",
  output: "./dist/my-plugin.acp",
});

console.log(ACP_HEADER); // ACSPluginBasedSystem-2.0
console.log(result.fileCount, result.size, result.warnings);
```

`packPlugin` returns:

```ts
{
  output: string;
  manifest: Record<string, unknown>;
  fileCount: number;
  size: number;
  header: string;
  warnings: string[];
}
```

## Header verification

The first 25 bytes of every generated archive are:

```sh
head -c 25 my-plugin.acp
# ACSPluginBasedSystem-2.0
```

The ZIP payload starts immediately after the newline.
