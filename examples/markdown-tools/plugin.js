"use strict";
acsPlugin = {
    actions: {
        wrapSelection: async (_arguments, api) => {
            if (!(await api.editor.hasSelection()))
                return;
            const selectedText = await api.editor.getSelectedText();
            if (selectedText === null)
                return;
            await api.editor.deleteSelection();
            await api.editor.insertText(`**${selectedText}**`);
        },
        showDialog: async (_arguments, api) => {
            await api.ui.showDialog("TypeScript plugin", "This dialog was opened by the JavaScript plugin host API.");
        },
        runGitStatus: async (_arguments, api) => {
            const project = await api.project.getInfo();
            if (!project.path) {
                await api.ui.showDialog("Git status", "Open a project first.");
                return;
            }
            try {
                const result = await api.terminal.run({
                    executable: "git",
                    args: ["status", "--short"],
                    cwd: project.path,
                });
                await api.ui.showDialog("Git status", result.exitCode === 0
                    ? result.stdout || "Working tree clean."
                    : result.stderr || `git exited with code ${result.exitCode}.`);
            }
            catch (error) {
                await api.ui.showDialog("Command not run", String(error));
            }
        },
    },
};
