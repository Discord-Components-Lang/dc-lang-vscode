import * as vscode from 'vscode'
import {LanguageClient, TransportKind} from 'vscode-languageclient/node'
import {chmodSync, readFileSync} from 'node:fs'
import {isAbsolute} from 'node:path'
import {randomBytes} from 'node:crypto'
import {Arguments, inspect} from './protocol'

let client: LanguageClient | undefined
const config = () => vscode.workspace.getConfiguration('dc')
const panels = new Map<vscode.TextDocument, Preview>()
const describe = (e: unknown) => e instanceof Error ? e.message : String(e)
const report = (e: unknown) => vscode.window.showErrorMessage('DC Lang — ' + describe(e))
let page: string

function count(item: unknown): number {
  if (!item || typeof item !== 'object') return 0
  return Number('type' in item && 'id' in item) +
    Object.values(item).reduce<number>((sum,v) => sum + count(v),0)
}

class Preview {
  readonly panel = vscode.window.createWebviewPanel('dc.preview','DC Lang',vscode.ViewColumn.Beside,
    {enableScripts:true,localResourceRoots:[],retainContextWhenHidden:true})
  private values = new Map<string,Arguments>()
  private selected?: string
  private timer?: NodeJS.Timeout
  private generation = 0

  constructor(readonly doc: vscode.TextDocument) {
    panels.set(doc,this)
    this.panel.title = 'DC · ' + doc.fileName.split(/[\\/]/).pop()
    this.panel.onDidDispose(() => {
      clearTimeout(this.timer)
      this.generation++
      panels.delete(doc)
    })
    this.panel.webview.onDidReceiveMessage(message => {
      if (message.generation !== this.generation) return
      if (message.action === 'export') return this.save().catch(report)
      if (message.action === 'select') this.selected = message.name
      if (message.action === 'apply' && this.selected) {
        try {
          const value = JSON.parse(message.args)
          if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('Expected a JSON object')
          this.values.set(this.selected,value)
        } catch (e) { return report(e) }
      }
      this.refresh()
    })
    this.refresh()
  }

  refresh() {
    clearTimeout(this.timer)
    const id = ++this.generation
    this.timer = setTimeout(() => this.draw(id),config().get<number>('delay',220))
  }

  private model() {
    const server = client
    if (!server) throw Error('Server unavailable. Run DC Lang: Restart Language Server.')
    return inspect((method,params) => server.sendRequest(method,params),
      {uri:this.doc.uri.toString(),version:this.doc.version},this.selected,this.values)
  }

  async save() {
    const id = this.generation
    const model = await this.model()
    const json = await model.exportJson()
    if (id !== this.generation) return
    const uri = await vscode.window.showSaveDialog({filters:{JSON:['json']},
      defaultUri:this.doc.isUntitled ? undefined : vscode.Uri.joinPath(this.doc.uri,'..',model.template+'.json')})
    if (uri && id === this.generation) await vscode.workspace.fs.writeFile(uri,Buffer.from(json+'\n'))
  }

  private async draw(generation: number) {
    const state: Record<string,unknown> = {generation,theme:config().get('theme'),mobile:config().get('mobile'),errors:[]}
    try {
      const model = await this.model()
      if (generation !== this.generation) return
      this.selected = model.template
      Object.assign(state,model)
      state.payload = await model.preview()
      state.count = count(state.payload)
    } catch (e) { state.error = describe(e) }
    if (generation !== this.generation) return
    const nonce = randomBytes(18).toString('base64')
    this.panel.webview.html = page.replace("script-src 'unsafe-inline'", "script-src 'nonce-"+nonce+"'")
      .replace('<script>', '<script nonce="'+nonce+'">')
      .replace('/*DATA*/', () => JSON.stringify(state).replaceAll('<','\\u003c'))
  }
}

export async function activate(context: vscode.ExtensionContext) {
  const log = vscode.window.createOutputChannel('Discord Components Lang')
  page = readFileSync(context.asAbsolutePath('client/preview.html'),'utf8')
  const watcher = vscode.workspace.createFileSystemWatcher('**/*.dc')
  const refresh = () => panels.forEach(p => p.refresh())
  const diskChange = (type:number) => async (uri:vscode.Uri) => {
    if (!client?.isRunning()) return
    await client.sendNotification('workspace/didChangeWatchedFiles',{changes:[{uri:uri.toString(),type}]})
    refresh()
  }
  context.subscriptions.push(watcher, watcher.onDidChange(diskChange(2)),
    watcher.onDidCreate(diskChange(1)), watcher.onDidDelete(diskChange(3)))
  async function start() {
    await deactivate()
    const override = config().get<string>('serverPath') || process.env.DCL_LSP
    const command = override || context.asAbsolutePath('bin/dcl-lsp'+(process.platform==='win32'?'.exe':''))
    if (!isAbsolute(command)) throw Error('dc.serverPath must be absolute')
    if (!override && process.platform !== 'win32') chmodSync(command,0o755)
    log.appendLine('Starting '+command)
    const server = new LanguageClient('dc','Discord Components Lang',{command,transport:TransportKind.stdio},
      {documentSelector:[{language:'dc',scheme:'file'},{language:'dc',scheme:'untitled'}],outputChannel:log})
    client = server
    await server.start()
    const version = await server.sendRequest<{protocol:number}>('dcl/version',{})
    log.appendLine(JSON.stringify(version))
    if (version.protocol !== 1) { await deactivate(); throw Error('Expected dcl-lsp protocol 1') }
    panels.forEach(p => p.refresh())
  }
  const command = (name:string,run:()=>unknown) => vscode.commands.registerCommand('dc.'+name,
    () => Promise.resolve().then(run).catch(report))
  function open() {
    const doc = vscode.window.activeTextEditor?.document
    if (!doc || doc.languageId !== 'dc') throw Error('Open a .dc file first')
    return panels.get(doc) ?? new Preview(doc)
  }
  context.subscriptions.push(log,command('restart',start),command('logs',()=>log.show()),
    command('preview',()=>open().panel.reveal(vscode.ViewColumn.Beside)),command('export',()=>open().save()),
    vscode.workspace.onDidChangeTextDocument(e=>{if(e.document.languageId==='dc') refresh()}),
    vscode.workspace.onDidCloseTextDocument(doc=>{panels.get(doc)?.panel.dispose(); if(doc.languageId==='dc') refresh()}),
    vscode.workspace.onDidChangeConfiguration(e=>{if(e.affectsConfiguration('dc')) panels.forEach(p=>p.refresh())}),
    {dispose:()=>panels.forEach(p=>p.panel.dispose())})
  await start().catch(report)
}

export async function deactivate() {
  const old = client
  client = undefined
  if (old) await old.dispose()
}
