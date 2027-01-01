<div align="center">
  <p><a href="README.ru.md">Русский</a> · <strong>English</strong></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Discord-Components-Lang/dc-lang-vscode/main/.github/logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Discord-Components-Lang/dc-lang-vscode/main/.github/logo-light.png">
    <img alt="DC Lang" src="https://raw.githubusercontent.com/Discord-Components-Lang/dc-lang-vscode/main/.github/logo-light.png" width="420">
  </picture>
  <p>VS Code · Preview .dc messages and modals as you type.</p>
</div>

<div align="center">

[![release-v0.3.0](https://img.shields.io/badge/release-v0.3.0-5865f2)](https://github.com/Discord-Components-Lang/dc-lang-vscode/releases/tag/v0.3.0) [![Apache 2.0](https://img.shields.io/badge/license-Apache--2.0-286a92)](LICENSE)

<a href="#install">Install</a> · <a href="#try-welcomedc">Try Welcome.dc</a> · <a href="#build-and-test">Build and test</a> · <a href="#modules">Modules</a>
</div>

---

## Install

Download the archive for your OS and CPU from [Releases](https://github.com/Discord-Components-Lang/dc-lang-vscode/releases/tag/v0.3.0). It includes dcl-lsp. No Rust installation is needed. In VS Code 1.90+ run **Extensions: Install from VSIX** and select the VSIX.

## Try Welcome.dc

```dc
message Welcome(name: String) {
    text("Hello, $name!")
}
```

Run **DC Lang: Open Preview**. Select a template and use **Apply JSON** to update its arguments. **Export JSON** saves the result. Set `dc.theme`, `dc.mobile` and `dc.delay` in Settings. Use **DC Lang: Show Logs** or **DC Lang: Restart Language Server** to troubleshoot.

Set the arguments to `{"name":"Ada"}` to see **Hello, Ada!**

The server provides diagnostics, completion, hover, signatures, definitions, references, rename, formatting, semantic tokens, quick fixes, folding and document symbols. Rename is local to the file. Update external argument keys separately.

[Examples](tests/fixtures) · Set `dc.serverPath` to override the bundled server and restart the language server.

## Build and test

Set DCL_LSP to an absolute path for a custom protocol 1 server. To build from source, clone [dc-lang-rust](https://github.com/Discord-Components-Lang/dc-lang-rust) beside this repository. Example for Linux x64 and Node.js 24. Use the matching target and executable on other platforms.

```sh
cargo build --manifest-path ../dc-lang-rust/Cargo.toml --release --locked -p dc-lang-lsp
npm ci
mkdir -p bin
cp ../dc-lang-rust/target/release/dcl-lsp bin/
npm test
npm run package -- --target linux-x64
```

[Release notes](CHANGELOG.md) · [Apache-2.0](LICENSE)


## Reusable message elements

```dc
component Greeting(user_name: String) {
    text("Hello, $user_name!")
}
message Welcome(first: String, second: String) {
    Greeting(user_name=first)
    Greeting(user_name=second)
}
```

Pass `{"first":"Ada","second":"Lin"}` to `Welcome` to produce two text elements. Components can call other components without recursion. Pass caller data explicitly. Only messages and modals appear as preview and render targets. Calls inside modals are invalid.

## Modules

Create two files in the same project. Save `shared.dc` first.

```dc
const BRAND = "DC"
struct Player { name: String }
component Greeting(player: Player) { text("$BRAND ${player.name}") }
```

`main.dc`

```dc
import { BRAND, Player, Greeting } from "./shared.dc"
message Main(player: Player) { text(BRAND) Greeting(player) }
```

Use Ctrl+Space in the quoted path, import list or call. F12 opens the source declaration. Edit BRAND and check the Main preview. Only local const, struct and component declarations can be imported. Cycles and paths outside the project are rejected.
