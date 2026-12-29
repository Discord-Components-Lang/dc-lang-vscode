const vscode = require('vscode')
const assert = require('node:assert/strict')
const wait = ms => new Promise(resolve => setTimeout(resolve,ms))

async function until(predicate, message) {
  for (let i=0;i<100;i++) {
    if (await predicate()) return
    await wait(100)
  }
  throw Error(message)
}

exports.run = async function() {
  const doc = await vscode.workspace.openTextDocument({language:'dc',content:'message Welcome(name: String) { text("🌟 Hi $name") }'})
  const editor = await vscode.window.showTextDocument(doc)
  const extension = vscode.extensions.getExtension('Discord-Components-Lang.dc-lang-vscode')
  await extension.activate()
  const diagnostics = () => vscode.languages.getDiagnostics(doc.uri)
  const at = () => doc.positionAt(doc.getText().lastIndexOf('name')+1)
  const lookup = () => vscode.commands.executeCommand('vscode.executeDefinitionProvider',doc.uri,at())
  await until(async () => (await lookup())?.length === 1,'missing definition after emoji')
  const replace = text => editor.edit(edit => edit.replace(new vscode.Range(doc.positionAt(0),doc.positionAt(doc.getText().length)),text))
  const valid = doc.getText()
  await replace('message Welcome { text() }')
  await until(()=>diagnostics().length === 1,'missing diagnostic')
  assert.equal(diagnostics()[0].source,'dcl')
  await vscode.commands.executeCommand('dc.restart')
  await replace(valid)
  await until(()=>!diagnostics().length,'stale diagnostic')
  await until(async () => (await lookup())?.length === 1,'missing definition after restart')
  assert.ok(doc.isDirty)
  const hover = await vscode.commands.executeCommand('vscode.executeHoverProvider',doc.uri,at())
  assert.ok(hover.length)
  const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider',doc.uri)
  assert.ok(symbols.length)
  const edits = await vscode.commands.executeCommand('vscode.executeDocumentRenameProvider',doc.uri,at(),'person')
  assert.equal(edits.get(doc.uri).length,2)
  await vscode.commands.executeCommand('dc.preview')
  await wait(1000)
  console.log('DC Lang Extension Host passed')
}
