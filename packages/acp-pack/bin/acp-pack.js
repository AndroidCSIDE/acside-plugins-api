#!/usr/bin/env node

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

import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { packPlugin } from "../src/index.js";

const USAGE = `Usage: acp-pack <plugin-dir> [options]

Package an ACS plugin folder into a .acp archive using the
ACSPluginBasedSystem-2.0 source format.

Options:
  -o, --out <file>   Output path (default: <plugin-name>.acp in the current directory)
      --no-validate  Skip manifest and actions.json validation
  -h, --help         Show this help
  -v, --version      Show the package version
`;

async function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        out: { type: "string", short: "o" },
        "no-validate": { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
    });
  } catch (error) {
    console.error(`acp-pack: ${error.message}`);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }

  const { values, positionals } = parsed;

  if (values.help) {
    console.log(USAGE);
    return;
  }

  if (values.version) {
    const packageJson = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    );
    console.log(packageJson.version);
    return;
  }

  if (positionals.length !== 1) {
    console.error("acp-pack: expected exactly one plugin directory");
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }

  try {
    const result = await packPlugin({
      pluginDir: positionals[0],
      output: values.out,
      validate: !values["no-validate"],
    });

    const displayName = result.manifest.displayName || result.manifest.name;
    const version = result.manifest.version ? ` v${result.manifest.version}` : "";
    console.log(`Packed ${displayName}${version}`);
    console.log(`  header: ${result.header}`);
    console.log(`  files:  ${result.fileCount}`);
    console.log(`  size:   ${formatBytes(result.size)}`);
    console.log(`  output: ${result.output}`);

    for (const warning of result.warnings) {
      console.warn(`warning: ${warning}`);
    }
  } catch (error) {
    console.error(`acp-pack: ${error.message}`);
    process.exitCode = 1;
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

main();
