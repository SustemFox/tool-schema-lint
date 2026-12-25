<div align="center">

<img src="docs/social-preview.png" alt="tool-schema-lint" width="100%">

# tool-schema-lint

**Lint MCP tool schemas before your agent misuses them.**

[![CI](https://github.com/rustemmustafingovua-byte/tool-schema-lint/actions/workflows/ci.yml/badge.svg)](https://github.com/rustemmustafingovua-byte/tool-schema-lint/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/tool-schema-lint?color=cb3837&logo=npm)](https://www.npmjs.com/package/tool-schema-lint)
[![license](https://img.shields.io/badge/license-MIT-8b949e?logo=opensourceinitiative)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-3c873a?logo=node.js)](https://nodejs.org)
[![paid](https://img.shields.io/badge/USDC-0x8aC6a229f254980CCd3Dd35CF5E1B7c08880B40E-2775ca?logo=ethereum)](https://base.org)

[**Docs**](https://rustemmustafingovua-byte.github.io/tool-schema-lint/) · [Issues](https://github.com/rustemmustafingovua-byte/tool-schema-lint/issues) · [Discussions](https://github.com/rustemmustafingovua-byte/tool-schema-lint/discussions)

</div>

---

Agents call tools wrongly because the schema is ambiguous. tool-schema-lint checks the things that cause that: a missing description, an input nobody explained, an optional parameter with no default, a string that should have been an enum, and a schema so big it eats the context.

## Install

```bash
# tarball из релиза: без токена и без npm-логина
npm i -g https://github.com/rustemmustafingovua-byte/tool-schema-lint/releases/download/v0.1.0/tool-schema-lint-0.1.0.tgz
```

<details>
<summary>Через GitHub Packages (нужен токен со scope read:packages)</summary>

```bash
npm i -g @rustemmustafingovua-byte/tool-schema-lint --registry=https://npm.pkg.github.com
```

</details>
## What it does

| | |
|---|---|
| **Real rules, not style** | missing description, vague description, optional without default, free-form string |
| **A score per tool set** | errors, warnings and the token cost of the schemas |
| **Suggested rewrites** | a description that names the required input |
| **Context cost** | how many tokens the tool definitions add to every request |


## Usage

```bash
tool-schema-lint tools.json
tool-schema-lint --stdin < tools.json
tool-schema-lint tools.json --suggest
tool-schema-lint tools.json --fix --dry-run
```

### Fix mode

`--fix` rewrites the descriptions it can improve without guessing: a missing one is filled from the same suggestion `--suggest` prints, and a description that never names its inputs gets the hint appended. Your wording survives; defaults, enums and names are left for you to decide.

```bash
tool-schema-lint tools.json --fix --dry-run   # print the diff, write nothing
tool-schema-lint tools.json --fix             # rewrite in place, original kept as tools.json.bak
tool-schema-lint tools.json --fix --out new.json
```

The file keeps its own indentation and line endings, and a run with nothing to fix writes nothing. A UTF-8 BOM is accepted. Writing over the source file — in place or via `--out` pointing at it — always keeps a backup first; if `<file>.bak` already exists, the next backup is numbered (`<file>.bak.1`, …) so an earlier original is never overwritten.

## CLI

```
tool-schema-lint — Lint MCP tool schemas before your agent misuses them.

USAGE
  tool-schema-lint tools.json
  tool-schema-lint --stdin < tools.json
  tool-schema-lint tools.json --suggest
  tool-schema-lint tools.json --fix [--dry-run]

COMMANDS / OPTIONS
  --stdin    read the tool list from standard input
  --suggest  print a rewritten description for every tool with findings
  --fix      rewrite descriptions in place and keep the original as <file>.bak
  --dry-run  with --fix: print the diff and write nothing
  --out FILE with --fix: write the result to FILE instead of editing in place

Exit code 1 when a tool has an error-level finding.

MIT · https://github.com/rustemmustafingovua-byte
```

## Part of a portfolio

| Project | What it does |
|---|---|
| [`opencode-free-stack`](https://github.com/rustemmustafingovua-byte/opencode-free-stack) | route to free models, fall back automatically |
| [`free-web-mcp`](https://github.com/rustemmustafingovua-byte/free-web-mcp) | web search for agents, zero credits |
| [`agent-x402`](https://github.com/rustemmustafingovua-byte/agent-x402) | pay per API call in USDC with a spend policy |

## Donate

MIT, forever. USDC on Base:

```
0x8aC6a229f254980CCd3Dd35CF5E1B7c08880B40E
```

## Support

Every tool here is MIT and free. If it saved you time, you can support the work:

- **USDC (Base):** `0x8aC6a229f254980CCd3Dd35CF5E1B7c08880B40E`
- **GitHub Sponsors:** https://github.com/sponsors/rustemmustafingovua-byte

Paid tiers of the hosted services are billed per call in USDC (x402) — no accounts, no keys.

## License

MIT © rustemmustafingovua-byte
