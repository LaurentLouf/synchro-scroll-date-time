// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

const path = require('node:path');

const thresholdSameSessionMS = 5 * 60 * 1000; // 5 minutes

let currentScrollTextEditorFileName: string;
let clearCurrentScrollTextEditorTask: NodeJS.Timeout | null = null;

function extractDateTimeFromFileName(stringWithDateTime: string) {
    const regexDateTime = new RegExp("(?<day>[0-9]{2})_(?<month>[0-9]{2})_(?<year>[0-9]{4})_(?<hour>[0-9]{2})_(?<minute>[0-9]{2})_(?<second>[0-9]{2})");
    let match = stringWithDateTime.match(regexDateTime);
    if (match !== null && match !== undefined && match.groups !== null && match.groups !== undefined) {
        let dateTime = new Date(Number(match.groups.year), Number(match.groups.month), Number(match.groups.day), Number(match.groups.hour), Number(match.groups.minute), Number(match.groups.second));
        return dateTime;
    } else {
        return null;
    }
}

function extractDateTimeFromLogLine(stringWithDateTime: string) {
    const regexDateTime = new RegExp("^(?<day>[0-9]{2})/(?<month>[0-9]{2})/(?<year>[0-9]{4});(?<hour>[0-9]{2}):(?<minute>[0-9]{2}):(?<second>[0-9]{2})");
    let match = stringWithDateTime.match(regexDateTime);
    if (match !== null && match !== undefined && match.groups !== null && match.groups !== undefined) {
        let dateTime = new Date(Number(match.groups.year), Number(match.groups.month), Number(match.groups.day), Number(match.groups.hour), Number(match.groups.minute), Number(match.groups.second));
        return dateTime;
    } else {
        return null;
    }
}

function filterFilesCloseInTime(dateTimeReference: Date) {
    return (files: vscode.Uri[]) => {
        let filesWithinThreshold: string[] = [];

        files.forEach(fileUri => {
            let dateTimeFile = extractDateTimeFromFileName(fileUri.path);
            if (dateTimeFile === null) {
                console.log("File " + fileUri.path + " does not contain a date in its file name, skipped");
                return;
            }

            if (Math.abs(dateTimeReference.valueOf() - dateTimeFile.valueOf()) < thresholdSameSessionMS) {
                filesWithinThreshold.push(fileUri.path);
            }
        });

        return filesWithinThreshold;
    };
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
    // Use the console to output diagnostic information (console.log) and errors (console.error)
    console.log("Welcome to the Synchro Scroll extension. Note that this extension works best when Breadcrumbs and Sticky Scroll are deactivated");

    // The command has been defined in the package.json file
    // Now provide the implementation of the command with registerCommand
    // The commandId parameter must match the command field in package.json
    const disposableOpenLogsSameDate = vscode.commands.registerCommand('log-synchro-scroll.openLogsSameDate', () => {
        // The code you place here will be executed every time your command is executed
        const editor = vscode.window.activeTextEditor;
        if (editor === undefined) {
            return;
        }

        console.log(editor?.document.fileName);

        // Get all files containing that date in their filename
        let files = vscode.workspace.findFiles("**/LOG_*.{txt}", path.basename(editor.document.fileName));
        let dateTimeReference = extractDateTimeFromFileName(editor.document.fileName);
        if (dateTimeReference === null) {
            return;
        }
        files.then((fileList) => {
            let filesWithinThreshold = filterFilesCloseInTime(dateTimeReference)(fileList);
            let filePickerOptions: vscode.QuickPickItem[] = [];
            filesWithinThreshold.forEach(filePath => {
                filePickerOptions.push({ "label": path.basename(filePath), "description": filePath });
            });
            vscode.window.showQuickPick(filePickerOptions, { "canPickMany": true }).then((filesSelected) => {
                if (filesSelected === undefined) {
                    return;
                }
                console.log(filesSelected);

                filesSelected.forEach(file => {
                    if (file.description !== undefined) {
                        vscode.workspace.openTextDocument(file.description).then(doc => vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside));
                    }
                });
            });
        });
    });


    const disposableScrollEvent = vscode.window.onDidChangeTextEditorVisibleRanges(({ textEditor, visibleRanges }) => {
        let referenceTextEditor = textEditor;
        let referenceDocument = referenceTextEditor.document;
        let dateTimeFirstLine = extractDateTimeFromLogLine(referenceDocument.lineAt(visibleRanges[0].start).text);
        let dateTimeLastLine = extractDateTimeFromLogLine(referenceDocument.lineAt(visibleRanges[0].end).text);

        // Save the file name of the editor that produced the scroll event and launch a task to reset it at some point in the future
        if (currentScrollTextEditorFileName === undefined || currentScrollTextEditorFileName === '') {
            currentScrollTextEditorFileName = textEditor.document.fileName;
        }
        if (clearCurrentScrollTextEditorTask !== null) {
            clearTimeout(clearCurrentScrollTextEditorTask);
            clearCurrentScrollTextEditorTask = null;
        }
        clearCurrentScrollTextEditorTask = setTimeout(() => { currentScrollTextEditorFileName = ''; }, 500);

        // If the current editor is different from the current scroller, ignore the event
        if (textEditor.document.fileName !== currentScrollTextEditorFileName) {
            return;
        }

        // If not date is present on the first or last line displayed in the current text editor, skip this search
        if (dateTimeFirstLine === null || dateTimeLastLine === null) {
            console.log(referenceDocument.lineAt(visibleRanges[0].start).text);
            console.log(referenceDocument.lineAt(visibleRanges[0].end).text);
            console.log("No date/time found on the first/last lines displayed on screen, skipping");
            return;
        }

        // Iterate through text editors visible
        console.log("----------------------------------------------");
        vscode.window.visibleTextEditors.forEach(otherTextEditor => {
            // First, skip the current text editor on which the scroll event was triggered
            if (otherTextEditor === referenceTextEditor) {
                return;
            }

            // Search the line with the closest date/time to the first line of the editor where the scroll happened
            let closestLineIndex: number = -1;
            let closestLineTimeDifference = Infinity;
            for (let iLine: number = 0; iLine < otherTextEditor.document.lineCount; iLine++) {
                const line = otherTextEditor.document.lineAt(iLine);
                let dateTimeLine = extractDateTimeFromLogLine(line.text);
                if (dateTimeLine !== null) {
                    if (Math.abs(dateTimeFirstLine.valueOf() - dateTimeLine.valueOf()) < closestLineTimeDifference) {
                        closestLineTimeDifference = Math.abs(dateTimeFirstLine.valueOf() - dateTimeLine.valueOf()) / 1000;
                        closestLineIndex = iLine;
                    }
                }
            }

            if (closestLineIndex !== -1) {
                // If the search did yield something, make sure we display the first line of a block with the same date
                let dateBlock = extractDateTimeFromLogLine(otherTextEditor.document.lineAt(closestLineIndex).text);
                for (let iLine: number = closestLineIndex - 1; iLine > 0; iLine--) {
                    if (extractDateTimeFromLogLine(otherTextEditor.document.lineAt(iLine).text) === dateBlock) {
                        closestLineIndex = iLine;
                    }
                }

                // Scroll to the position found
                let positionStart = new vscode.Position(closestLineIndex, 0);
                let positionEnd = new vscode.Position(closestLineIndex + (otherTextEditor.visibleRanges[0].end.line - otherTextEditor.visibleRanges[0].start.line), 0);
                console.log("Scrolling " + otherTextEditor.document.fileName + " at " + positionStart.line + " -> " + positionEnd.line);
                let newRange = new vscode.Range(positionStart, positionEnd);
                otherTextEditor.revealRange(newRange, vscode.TextEditorRevealType.AtTop);
            }

        });
    });


    context.subscriptions.push(disposableOpenLogsSameDate);
    context.subscriptions.push(disposableScrollEvent);
}

// This method is called when your extension is deactivated
export function deactivate() { }
