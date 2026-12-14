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

import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { zipSync } from "fflate";

/** Magic header for source-based ACS plugin packages. */
export const ACP_HEADER = "ACSPluginBasedSystem-2.0\n";

/** Header bytes, written at offset 0 of every .acp file produced by this package. */
export const ACP_HEADER_BYTES = Buffer.from(ACP_HEADER, "utf8");

if (ACP_HEADER_BYTES.length !== 25) {
  throw new Error(`ACP header must be 25 bytes, got ${ACP_HEADER_BYTES.length}`);
}

const PLUGIN_ID = /^[A-Za-z0-9._-]{1,128}$/;
const MAX_RELATIVE_PATH_LENGTH = 4096;
const SKIP_NAMES = new Set([
  ".git",
  ".gradle",
  ".idea",
  ".vscode",
  ".DS_Store",
  "Thumbs.db",
  "node_modules",
]);

/**
 * Package an author plugin directory into an ACS .acp archive.
 *
 * The output is the 2.0 source-package format: the 25-byte
 * `ACSPluginBasedSystem-2.0\n` header followed by a plain ZIP archive whose entries are stored
 * under `meta/`.
 *
 * @param {object} options
 * @param {string} options.pluginDir Directory containing `plugin.json`.
 * @param {string} [options.output] Output `.acp` path. Defaults to `<plugin-name>.acp` in the cwd.
 * @param {boolean} [options.validate=true] Validate the manifest and declared executables.
 * @param {number} [options.compressionLevel=6] ZIP compression level from 0 to 9.
 * @returns {Promise<{
 *   output: string,
 *   manifest: Record<string, unknown>,
 *   fileCount: number,
 *   size: number,
 *   header: string,
 *   warnings: string[],
 * }>}
 */
export async function packPlugin({
  pluginDir,
  output,
  validate = true,
  compressionLevel = 6,
} = {}) {
  if (!pluginDir || typeof pluginDir !== "string") {
    throw new Error("pluginDir is required");
  }

  const root = path.resolve(pluginDir);
  const rootStat = await stat(root);
  if (!rootStat.isDirectory()) {
    throw new Error(`Plugin directory is not a directory: ${root}`);
  }
  const rootReal = await realpath(root);

  const manifestPath = path.join(root, "plugin.json");
  const manifestReal = await realpath(manifestPath).catch(() => null);
  if (!manifestReal || !isWithin(rootReal, manifestReal)) {
    throw new Error(`plugin.json not found in ${root}`);
  }

  const manifest = await readManifest(manifestReal);
  if (!manifest.name || typeof manifest.name !== "string" || !PLUGIN_ID.test(manifest.name)) {
    throw new Error(
      "plugin.json name must be 1-128 characters using letters, digits, dots, hyphens, or underscores",
    );
  }

  const finalOutput = output ?? path.join(process.cwd(), `${manifest.name}.acp`);
  const resolvedOutput = path.resolve(finalOutput);
  if (resolvedOutput === root) {
    throw new Error("Output path must not be the plugin directory");
  }

  const warnings = [];
  const files = await collectFiles(root, resolvedOutput, warnings);
  if (!files.has("plugin.json")) {
    throw new Error(`plugin.json not found in ${root}`);
  }

  if (validate) {
    validateManifest(manifest, files, warnings);
    await validateActionsJson(files, warnings);
  }

  const entries = {};
  for (const [relativePath, absolutePath] of [...files.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const data = await readFile(absolutePath);
    entries[`meta/${relativePath}`] = new Uint8Array(data);
  }

  const zip = zipSync(entries, { level: compressionLevel });
  const archive = Buffer.concat([ACP_HEADER_BYTES, Buffer.from(zip)]);

  await mkdir(path.dirname(resolvedOutput), { recursive: true });
  await writeFile(resolvedOutput, archive);

  return {
    output: resolvedOutput,
    manifest,
    fileCount: files.size,
    size: archive.length,
    header: ACP_HEADER.trimEnd(),
    warnings,
  };
}

async function collectFiles(root, outputPath, warnings) {
  const files = new Map();
  const rootReal = await realpath(root);

  async function walk(directory, relativeDirectory) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (SKIP_NAMES.has(entry.name)) continue;

      const absolutePath = path.join(directory, entry.name);
      const relativePath = relativeDirectory
        ? `${relativeDirectory}/${entry.name}`
        : entry.name;
      const entryStat = await lstat(absolutePath);

      if (entryStat.isSymbolicLink()) {
        warnings.push(`Skipped symbolic link: ${relativePath}`);
        continue;
      }

      if (entryStat.isDirectory()) {
        await walk(absolutePath, relativePath);
        continue;
      }

      if (!entryStat.isFile()) {
        warnings.push(`Skipped non-regular file: ${relativePath}`);
        continue;
      }

      if (path.resolve(absolutePath) === outputPath) continue;
      if (entry.name.toLowerCase().endsWith(".acp")) continue;
      if (!isSafeRelativePath(relativePath)) {
        throw new Error(`Invalid file path in plugin directory: ${relativePath}`);
      }

      const realFile = await realpath(absolutePath);
      if (realFile !== rootReal && !realFile.startsWith(`${rootReal}${path.sep}`)) {
        throw new Error(`File escapes the plugin directory: ${relativePath}`);
      }

      files.set(relativePath, absolutePath);
    }
  }

  await walk(root, "");
  return files;
}

async function readManifest(manifestPath) {
  const text = await readFile(manifestPath, "utf8");
  try {
    const manifest = JSON.parse(text);
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
      throw new Error("plugin.json must contain a JSON object");
    }
    return manifest;
  } catch (error) {
    throw new Error(`Invalid plugin.json: ${error.message}`);
  }
}

function validateManifest(manifest, files, warnings) {
  if (manifest.executables !== undefined) {
    if (!Array.isArray(manifest.executables)) {
      throw new Error("plugin.json executables must be an array");
    }
    for (const executable of manifest.executables) {
      if (typeof executable !== "string" || !isSafeRelativePath(executable)) {
        throw new Error(`Invalid executable path in plugin.json: ${String(executable)}`);
      }
      if (!files.has(executable)) {
        throw new Error(`Executable declared in plugin.json is missing: ${executable}`);
      }
    }
  }

  for (const field of ["readme", "icon"]) {
    const value = manifest[field];
    if (typeof value === "string" && value.length > 0 && !files.has(value)) {
      warnings.push(`plugin.json ${field} file is missing: ${value}`);
    }
  }
}

async function validateActionsJson(files, warnings) {
  const actionsPath = files.get("actions.json");
  if (!actionsPath) return;

  let actions;
  try {
    actions = JSON.parse(await readFile(actionsPath, "utf8"));
  } catch (error) {
    throw new Error(`Invalid actions.json: ${error.message}`);
  }

  if (!actions || typeof actions !== "object" || !Array.isArray(actions.actions)) {
    throw new Error("actions.json must contain an actions array");
  }

  for (const action of actions.actions) {
    if (!action || typeof action !== "object") continue;
    const script = action.pluginConfig?.script;
    if (typeof script === "string" && script.length > 0 && !files.has(script)) {
      warnings.push(`Action ${action.id ?? "(unknown)"} script is missing: ${script}`);
    }
    const iconPath = action.iconPath;
    if (typeof iconPath === "string" && iconPath.length > 0 && !files.has(iconPath)) {
      warnings.push(`Action ${action.id ?? "(unknown)"} icon is missing: ${iconPath}`);
    }
  }
}

function isSafeRelativePath(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_RELATIVE_PATH_LENGTH &&
    !value.startsWith("/") &&
    !value.includes("\\") &&
    !value.includes("\0") &&
    value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")
  );
}

function isWithin(root, file) {
  const rootPath = path.resolve(root);
  const filePath = path.resolve(file);
  return filePath === rootPath || filePath.startsWith(`${rootPath}${path.sep}`);
}
