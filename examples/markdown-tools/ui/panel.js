const selectionText = document.getElementById("selection-text");
const selectionStatus = document.getElementById("selection-status");

async function refreshSelection() {
  const selectedText = await acs.editor.getSelectedText();
  selectionText.textContent = selectedText ?? "No text selected in the editor.";
  selectionStatus.textContent = selectedText ? "Selection is ready." : "";
}

document.getElementById("refresh-selection").addEventListener("click", async () => {
  try {
    await refreshSelection();
  } catch (error) {
    selectionStatus.textContent = error.message;
  }
});

document.getElementById("bold-selection").addEventListener("click", async () => {
  try {
    const selectedText = await acs.editor.getSelectedText();
    if (selectedText === null) {
      selectionStatus.textContent = "Select text in the editor first.";
      return;
    }

    await acs.editor.deleteSelection();
    await acs.editor.insertText(`**${selectedText}**`);
    selectionText.textContent = `**${selectedText}**`;
    selectionStatus.textContent = "Updated the editor selection.";
  } catch (error) {
    selectionStatus.textContent = error.message;
  }
});

refreshSelection().catch((error) => {
  selectionStatus.textContent = error.message;
});
