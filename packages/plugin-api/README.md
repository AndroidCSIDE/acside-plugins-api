# @acside/plugin-api

Type declarations for the global `acs` and `acsPlugin` APIs available to plugins in Android Code
Studio. This package contains types only. It adds no runtime code.

## Install

This package is not available from the npm registry yet. Until its first release, copy `index.d.ts`
into your plugin project as `acs-plugin-api.d.ts`. After release, install it as shown below.

```sh
npm install --save-dev @acside/plugin-api
```

Add the package to the TypeScript project's `types` list:

```json
{
  "compilerOptions": {
    "types": ["@acside/plugin-api"]
  }
}
```

Alternatively, reference the package in a TypeScript source file:

```ts
/// <reference types="@acside/plugin-api" />
```

The declarations describe the host API and do not provide implementations.
Plugins still run inside Android Code Studio, which supplies the `acs` and
`acsPlugin` globals.

See the [plugin API guide](https://github.com/AndroidCSIDE/acside-plugins-api/blob/dev),
[API reference](https://github.com/AndroidCSIDE/acside-plugins-api/blob/dev/docs/api-reference.md),
and [getting started tutorial](https://github.com/AndroidCSIDE/acside-plugins-api/blob/dev/docs/getting-started.md)
for usage details.
