# Gradle API Tester

A plugin that exercises each `acs.gradle` method and reports `pass`, `warn`, `fail`, or `skip`.

## Install

Install this directory as a plugin in ACSIDE. Its ID is `test-gradle-api`.

## Use

1. Open a Gradle project and let the initial sync finish.
2. Open **Gradle API Tester** from the editor drawer.
3. Choose a module from **Project path** if you want to test a specific module. Leave it on **root / default** to let the API choose the best module.
4. Press **Run all**.

The classpath test calls `acs.gradle.getClasspath()` without a project path. The API picks `:app` when it exists, then the first Android module with entries, then any module with entries. If the result is empty, the report shows which module was selected.

## Checks

- Project detection through `acs.project.getInfo()`
- `getInfo()`
- `getProjects()`
- `getClasspath()` with defaults
- `getClasspath({ projectPath, configuration, sourceSet })`
- `getTasks()`
- `getTasks({ projectPath, group })`
- `runTask()` with output, progress, and finish events
- `cancel()`
- `onDidChangeModel()`
- `sync()`
- Non-Gradle fallback behavior

The run and cancel checks use the same approval flow as `terminal.run()`, so approve the command when ACSIDE asks.
