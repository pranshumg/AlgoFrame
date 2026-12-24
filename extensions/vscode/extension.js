// AlgoFrame for VS Code: opens your selection (or the whole file) in the AlgoFrame studio.
const vscode = require("vscode");
const { MAX_CODE, tidy, fileNameFor, studioLink } = require("./lib/link");
const { serveOnce } = require("./lib/handoff");

async function openInAlgoFrame() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return vscode.window.showInformationMessage("Open a file first, then try again.");

  const { document, selections } = editor;
  const picked = selections.filter((s) => !s.isEmpty).sort((a, b) => a.start.compareTo(b.start));
  const raw = picked.length ? picked.map((s) => selectedText(document, s)).join("\n") : document.getText();
  const code = tidy(raw, Number(editor.options.tabSize) || 4);

  if (!code) return vscode.window.showInformationMessage("There's no code here to frame yet.");
  if (code.length > MAX_CODE)
    return vscode.window.showWarningMessage("That's too much code for one image. Select just the part you want to show.");

  const link = studioLink({ code, languageId: document.languageId, filename: fileNameFor(document) });
  try {
    // VS Code in the browser has no short-link limit, and can't reach a page on this computer.
    const inBrowser = vscode.env.uiKind === vscode.UIKind.Web;
    const opened = await vscode.env.openExternal(vscode.Uri.parse(inBrowser ? link : await serveOnce(link)));
    if (!opened) throw new Error("The browser didn't open.");
  } catch (e) {
    const copy = "Copy link";
    const answer = await vscode.window.showErrorMessage(`Couldn't open AlgoFrame. ${e instanceof Error ? e.message : ""}`.trim(), copy);
    if (answer === copy) await vscode.env.clipboard.writeText(link);
  }
}

/** A selection that starts after a line's indentation still counts that indentation, so lines stay aligned. */
function selectedText(document, selection) {
  const line = document.lineAt(selection.start.line);
  const start = selection.start.character <= line.firstNonWhitespaceCharacterIndex ? line.range.start : selection.start;
  return document.getText(new vscode.Range(start, selection.end));
}

exports.activate = (context) => {
  context.subscriptions.push(vscode.commands.registerCommand("algoframe.open", openInAlgoFrame));
};
exports.deactivate = () => {};
