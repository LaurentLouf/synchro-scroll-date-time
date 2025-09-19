// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "log-synchro-scroll" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('log-synchro-scroll.openLogsSameDate', () => {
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

	context.subscriptions.push(disposable);
}

// This method is called when your extension is deactivated
export function deactivate() { }
