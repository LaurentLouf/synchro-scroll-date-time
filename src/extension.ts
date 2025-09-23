// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

const path = require('node:path');

const thresholdSameSessionMS = 5 * 60 *1000; // 5 minutes

function extractDateTime(stringWithDateTime: string) {
	const regexDateTime = new RegExp("(?<day>[0-9]{2})_(?<month>[0-9]{2})_(?<year>[0-9]{4})_(?<hour>[0-9]{2})_(?<minute>[0-9]{2})_(?<second>[0-9]{2})");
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
		files.forEach(fileUri => {
			let dateTimeFile = extractDateTime(fileUri.path);
            if ( dateTimeFile === null )
            {
                console.log("File " + fileUri.path + " does not contain a date in its file name, skipped");
                return;
            }

            if( Math.abs(dateTimeReference.valueOf() - dateTimeFile.valueOf() ) < thresholdSameSessionMS )
            {
			    console.log(fileUri.path + " OK");
                vscode.workspace.openTextDocument(fileUri).then(doc => vscode.window.showTextDocument(doc));
            }
        });
	};
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "log-synchro-scroll" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposableOpenLogsSameDate = vscode.commands.registerCommand('log-synchro-scroll.openLogsSameDate', () => {
		// The code you place here will be executed every time your command is executed
		const editor = vscode.window.activeTextEditor;
		console.log(editor?.document.fileName);

		// Get the date in the filename
		const regexDateFileName = new RegExp("[0-9]{2}_[0-9]{2}_[0-9]{4}");
		let match = editor?.document.fileName.match(regexDateFileName);
		if (match === null) {
			return;
		}
		let date = match[0];
		console.log("Date extracted from fileName " + editor?.document.fileName + " : " + date)

		let files = editor?.workspace.findFiles("**/*" + date + "*.log");


		// Get all files containing that date in their filename


		let filePath: string;
		var openPath = vscode.Uri.parse("file:///" + filePath); //A request file path
		vscode.workspace.openTextDocument(openPath).then(doc => {
			vscode.window.showTextDocument(doc);
		});

	});

	context.subscriptions.push(disposableOpenLogsSameDate);
}

// This method is called when your extension is deactivated
export function deactivate() { }
