"use strict";

async function getSelectedText(api) {
  if (!(await api.editor.hasSelection())) {
    return null;
  }
  const selectedText = await api.editor.getSelectedText();
  return selectedText && selectedText.length > 0 ? selectedText : null;
}

async function replaceSelection(api, transform) {
  const selectedText = await getSelectedText(api);
  if (selectedText === null) {
    await api.ui.showDialog(
      "Context Menu Lab",
      "Select some text in the editor, then run this action again.",
    );
    return;
  }

  const nextText = transform(selectedText);
  if (nextText === selectedText) {
    return;
  }

  await api.editor.deleteSelection();
  await api.editor.insertText(nextText);
}

acsPlugin = {
  actions: {
    wrapBold: async (_arguments, api) => {
      await replaceSelection(api, (text) => `**${text}**`);
    },

    wrapCode: async (_arguments, api) => {
      await replaceSelection(api, (text) => "`" + text + "`");
    },

    uppercase: async (_arguments, api) => {
      await replaceSelection(api, (text) => text.toUpperCase());
    },

    lowercase: async (_arguments, api) => {
      await replaceSelection(api, (text) => text.toLowerCase());
    },

    showSelectionInfo: async (_arguments, api) => {
      const selectedText = await getSelectedText(api);
      if (selectedText === null) {
        await api.ui.showDialog(
          "Selection info",
          "No text is selected. Select a word or a block of text first.",
        );
        return;
      }

      const lines = selectedText.split(/\r?\n/).length;
      const preview =
        selectedText.length > 300
          ? `${selectedText.slice(0, 300)}\n…`
          : selectedText;
      await api.ui.showDialog(
        "Selection info",
        `${selectedText.length} character(s) across ${lines} line(s).\n\n${preview}`,
      );
    },

    showDialog: async (_arguments, api) => {
      await api.ui.showDialog(
        "Context Menu Lab",
        "This action was opened from a nested editor context-menu entry. " +
          "The same plugin also declares a submenu in actions.json.",
      );
    },
  },
};
