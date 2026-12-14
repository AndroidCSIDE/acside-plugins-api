# Context Menu Lab

This sample demonstrates drawer ordering, XML drawable icons, and nested text-selection menus.

The plugin contributes:

- A drawer tab named **Menu Lab** at `order: 2` with a custom `icons/build.xml` vector icon.
- A manifest-declared **Toolbox** context menu with nested submenus.
- A top-level `actions.json` submenu named **Quick actions** with its own nested **More** submenu.
- A flat `actions.json` action that appears directly in the text-selection menu.
- XML icons on several nodes. Leaves without an icon use the default extension icon.

## Files

```text
context-menu-lab/
├── plugin.json
├── actions.json
├── plugin.js
├── icons/
│   ├── bolt.xml
│   ├── build.xml
│   ├── code.xml
│   ├── edit.xml
│   └── search.xml
└── ui/
    └── index.html
```

`plugin.js` is plain JavaScript, so this example does not need a TypeScript build step.

## Install

Package this folder with the ACS packager. Install the plugin in ACS and enable **Context Menu Lab** in the Plugins screen.

```sh
npx @acside/acp-pack . -o context-menu-lab.acp
```

The generated archive starts with `ACSPluginBasedSystem-2.0` and contains the plugin files under `meta/`. Keep the `icons/` folder in the package. The resulting `.acp` archive should contain `meta/icons/*.xml` next to `meta/plugin.json`.

Open a project and enter the editor. The **Menu Lab** tab appears in the drawer. Select it to open the sample page.

## Drawer ordering

The drawer tab declares:

```json
{
  "id": "lab",
  "title": "Menu Lab",
  "entry": "ui/index.html",
  "iconPath": "icons/build.xml",
  "order": 2
}
```

Rules used by the drawer:

- Position `0` is always the File Tree and cannot be moved or overridden.
- Lower `order` values appear first.
- Values below `1` are clamped to `1`.
- A plugin requesting an occupied position is inserted there, and the built-in tab at that position moves down.
- Ties are sorted by plugin ID, with plugin tabs before built-ins.
- A drawer view without `order` is appended after the built-in tabs.

Because this sample requests `order: 2`, **Menu Lab** appears before the built-in Agent tab and the tabs after it shift down. The File Tree remains first.

## XML icons

The drawer and context-menu icons point at Android XML drawables:

```json
"iconPath": "icons/build.xml"
```

The plugin may also use `"icon": "icons/build.xml"` for a drawer view. The loader accepts self-contained XML drawable roots such as `vector`, `shape`, `selector`, `layer-list`, and `ripple`.

Raster images and raster XML are rejected, including PNG, JPEG, WebP, GIF, BMP, SVG, `<bitmap>`, and `<animation-list>`. Keep icons self-contained because plugin-local `@drawable` references are not resolved. If an icon is missing or invalid, the host falls back to the default extension icon.

## Manifest context menu

`plugin.json` declares a recursive tree under `contributes.editorContextMenu`:

```json
{
  "id": "toolbox",
  "title": "Toolbox",
  "iconPath": "icons/build.xml",
  "order": 5,
  "children": [
    {
      "id": "selection",
      "title": "Selection",
      "iconPath": "icons/edit.xml",
      "children": [
        {
          "id": "formatting",
          "title": "More formatting",
          "iconPath": "icons/bolt.xml",
          "children": [
            {
              "id": "uppercase",
              "title": "Uppercase selection",
              "action": "context-menu-lab.uppercase"
            }
          ]
        }
      ]
    }
  ]
}
```

A node with `children` is a submenu. A leaf must have either:

- `action`, referencing an action declared in `actions.json`. Or
- an inline `pluginConfig` object.

Nesting is recursive. The loader applies a safety budget of 128 nodes per level and 512 nodes total across enabled plugins.

## `actions.json` nesting

A top-level `actions.json` entry can also declare `children` and use the same node shape:

```json
{
  "id": "context-menu-lab.quickActions",
  "title": "Quick actions",
  "iconPath": "icons/bolt.xml",
  "order": 20,
  "children": [
    {
      "id": "wrapBold",
      "title": "Wrap in bold",
      "iconPath": "icons/edit.xml",
      "action": "context-menu-lab.wrapBold"
    },
    {
      "id": "more",
      "title": "More",
      "children": [
        {
          "id": "showDialog",
          "title": "Show plugin dialog",
          "pluginConfig": {
            "runtime": "javascript",
            "script": "plugin.js",
            "function": "showDialog"
          }
        }
      ]
    }
  ]
}
```

Entries with `children` are skipped by the flat action loader and loaded as context-menu submenus. Child IDs are namespaced under the parent ID.

The flat action `context-menu-lab.showSelectionInfoFlat` uses:

```json
"showIn": ["context_menu"],
"iconPath": "icons/search.xml",
"order": 30
```

That makes it appear directly in the text-selection menu without a parent submenu.

Actions used only as `action` references in a manifest submenu use `"showIn": ["no_where"]` so they do not also appear as standalone menu entries.

## Try the actions

1. Select some text in the editor.
2. Open the text-selection menu that contains Copy, Paste, Cut, and Select all.
3. Open **Toolbox**, then **Selection**. Run **Wrap in bold** or **Wrap in code**.
4. Open **Toolbox**, then **Selection**, then **More formatting**. Run **Uppercase selection** or **Lowercase selection**.
5. Open **Quick actions**, then **More**, then **Show plugin dialog** to try a submenu declared in `actions.json`.
6. Run **Show selection info** directly from the text-selection menu.

The drawer page also has buttons for `acs.ui.showDialog()` and `acs.editor.getSelectedText()` so you can confirm that the host bridge is active.

## Related documentation

- [Manifest reference: editor context menu](../../docs/manifest-reference.md#editor-context-menu)
- [Manifest reference: custom editor views](../../docs/manifest-reference.md#custom-editor-views)
- [Plugin API declarations](../../acs-plugin-api.d.ts)
