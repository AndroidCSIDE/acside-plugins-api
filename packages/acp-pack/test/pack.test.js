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

import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { ACP_HEADER, ACP_HEADER_BYTES, packPlugin } from "../src/index.js";

async function createPlugin(files) {
  const root = await mkdtemp(path.join(os.tmpdir(), "acp-pack-test-"));
  for (const [relativePath, contents] of Object.entries(files)) {
    const target = path.join(root, relativePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
  return root;
}

test("writes the 2.0 header and a meta-prefixed zip", async () => {
  const pluginDir = await createPlugin({
    "plugin.json": JSON.stringify({
      name: "test-plugin",
      displayName: "Test Plugin",
      version: "1.2.3",
    }),
    "actions.json": JSON.stringify({ version: 1, actions: [] }),
    "plugin.js": "console.log('ok');",
    "icons/icon.xml": "<vector />",
    "README.md": "# Test",
    "node_modules/skip.txt": "skip",
    ".git/skip.txt": "skip",
    "existing.acp": "skip",
  });
  const output = path.join(pluginDir, "..", `${path.basename(pluginDir)}.acp`);

  try {
    const result = await packPlugin({ pluginDir, output });
    const archive = await readFile(result.output);

    assert.deepEqual(archive.subarray(0, ACP_HEADER_BYTES.length), ACP_HEADER_BYTES);
    assert.equal(archive.subarray(0, 25).toString("utf8"), ACP_HEADER);
    assert.equal(result.header, ACP_HEADER.trimEnd());
    assert.equal(result.manifest.name, "test-plugin");
    assert.equal(result.warnings.length, 0);

    const entries = unzipSync(new Uint8Array(archive.subarray(ACP_HEADER_BYTES.length)));
    assert.deepEqual(Object.keys(entries).sort(), [
      "meta/README.md",
      "meta/actions.json",
      "meta/icons/icon.xml",
      "meta/plugin.js",
      "meta/plugin.json",
    ]);
    assert.equal(strFromU8(entries["meta/plugin.js"]), "console.log('ok');");
  } finally {
    await rm(pluginDir, { recursive: true, force: true });
    await rm(output, { force: true });
  }
});

test("rejects an invalid plugin id", async () => {
  const pluginDir = await createPlugin({
    "plugin.json": JSON.stringify({ name: "../escape" }),
  });
  try {
    await assert.rejects(() => packPlugin({ pluginDir }), /plugin\.json name/);
  } finally {
    await rm(pluginDir, { recursive: true, force: true });
  }
});

test("rejects a missing declared executable", async () => {
  const pluginDir = await createPlugin({
    "plugin.json": JSON.stringify({ name: "test-plugin", executables: ["bin/tool"] }),
  });
  try {
    await assert.rejects(() => packPlugin({ pluginDir }), /Executable declared/);
  } finally {
    await rm(pluginDir, { recursive: true, force: true });
  }
});
