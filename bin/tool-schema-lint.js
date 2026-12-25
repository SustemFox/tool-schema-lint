#!/usr/bin/env node
/**
 * tool-schema-lint — check MCP tool definitions before your agent misuses them.
 *
 *   tool-schema-lint tools.json
 *   tool-schema-lint --stdin < tools.json
 *   tool-schema-lint --suggest
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { lintTools, suggestDescription } from "../src/index.js"
import { fixDocument } from "../src/fix.js"
import { unifiedDiff } from "../src/diff.js"

// --- CLI shell: --help / --version -------------------------------------------
const HELP = "tool-schema-lint — Lint MCP tool schemas before your agent misuses them.\n\nUSAGE\n  tool-schema-lint tools.json\n  tool-schema-lint --stdin < tools.json\n  tool-schema-lint tools.json --suggest\n  tool-schema-lint tools.json --fix [--dry-run]\n\nCOMMANDS / OPTIONS\n  --stdin    read the tool list from standard input\n  --suggest  print a rewritten description for every tool with findings\n  --fix      rewrite descriptions in place and keep the original as <file>.bak\n  --dry-run  with --fix: print the diff and write nothing\n  --out FILE with --fix: write the result to FILE instead of editing in place\n\nExit code 1 when a tool has an error-level finding.\n\nMIT · https://github.com/rustemmustafingovua-byte"
const VERSION = "0.1.0"
if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(HELP)
  process.exit(0)
}
if (process.argv.includes("--version") || process.argv.includes("-V")) {
  console.log(VERSION)
  process.exit(0)
}


const argv = process.argv.slice(2)

function parseArgs(args) {
  const opts = { stdin: false, suggest: false, fix: false, dryRun: false, out: null, file: null }
  const fail = (msg) => { console.error(msg); process.exit(2) }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === "--stdin") opts.stdin = true
    else if (arg === "--suggest") opts.suggest = true
    else if (arg === "--fix") opts.fix = true
    else if (arg === "--dry-run") opts.dryRun = true
    else if (arg === "--out") {
      if (!args[i + 1] || args[i + 1].startsWith("-")) fail("--out needs a file")
      opts.out = args[++i]
    }
    else if (arg.startsWith("--out=")) {
      opts.out = arg.slice("--out=".length)
      if (!opts.out) fail("--out needs a file")
    }
    else if (arg.startsWith("-")) fail(`unknown option: ${arg}`)
    else if (!opts.file) opts.file = arg
    else fail(`unexpected argument: ${arg}`)
  }
  if (opts.dryRun && !opts.fix) fail("--dry-run only works with --fix")
  if (opts.out && !opts.fix) fail("--out only works with --fix")
  return opts
}

const options = parseArgs(argv)

/** Match the indentation the file already uses, so the diff stays small. */
function indentOf(text) {
  const line = text.split("\n").find((l) => /^[ \t]+\S/.test(l))
  if (!line) return 2
  const lead = /^([ \t]+)/.exec(line)[1]
  return lead.includes("\t") ? "\t" : lead.length
}

let raw = ""
if (options.stdin) {
  raw = readFileSync(0, "utf8")
} else {
  if (!options.file || !existsSync(options.file)) {
    console.error("usage: tool-schema-lint <tools.json> | --stdin")
    process.exit(2)
  }
  raw = readFileSync(options.file, "utf8")
}

if (options.fix) {
  // Windows editors write a UTF-8 BOM; JSON.parse refuses it.
  const source = raw.replace(/^\uFEFF/, "")
  let parsed
  try { parsed = JSON.parse(source) } catch (err) {
    console.error(`invalid JSON: ${err.message}`); process.exit(2)
  }
  let data, changes
  try { ({ data, changes } = fixDocument(parsed)) } catch (err) {
    console.error(err.message); process.exit(2)
  }
  if (!changes.length) {
    console.error("no changes: every description already names its inputs")
    process.exit(0)
  }
  const target = options.out || options.file
  if (!target) {
    console.error("--fix needs somewhere to write: pass a file, or --out <file> with --stdin")
    process.exit(2)
  }
  const eol = source.includes("\r\n") ? "\r\n" : "\n"
  const next = (JSON.stringify(data, null, indentOf(source)) + "\n").replace(/\n/g, eol)
  process.stdout.write(unifiedDiff(source, next, { aLabel: options.file || "stdin", bLabel: target }))
  if (options.dryRun) {
    console.error(`dry run: ${changes.length} description(s) would change in ${target}`)
    process.exit(0)
  }
  const overwritesSource = options.file && resolve(target) === resolve(options.file)
  if (overwritesSource) {
    let backup = `${options.file}.bak`
    for (let n = 1; existsSync(backup); n++) backup = `${options.file}.bak.${n}`
    writeFileSync(backup, raw)
    console.error(`original kept as ${backup}`)
  }
  writeFileSync(target, next)
  console.error(`rewrote ${changes.length} description(s) in ${target}`)
  process.exit(0)
}
let data
try { data = JSON.parse(raw.replace(/^\uFEFF/, "")) } catch (err) {
  console.error(`invalid JSON: ${err.message}`); process.exit(2)
}
if (!Array.isArray(data) && !Array.isArray(data?.tools)) {
  console.error("expected a tool array, or an object with a `tools` array"); process.exit(2)
}
const tools = Array.isArray(data) ? data : data.tools || []
const report = lintTools(tools)

console.log(`\n${report.tools} tool(s)  ·  score ${report.score}/100  ·  ~${report.tokens} tokens of schema`)
console.log(`errors ${report.errors} · warnings ${report.warns} · info ${report.infos}  →  ${report.verdict}\n`)
for (const i of report.issues) {
  const mark = i.severity === "error" ? "✗" : i.severity === "warn" ? "!" : "·"
  console.log(`  ${mark} [${i.tool || "-"}] ${i.rule}${i.detail ? " — " + i.detail : ""}`)
}
if (argv.includes("--suggest")) {
  console.log("\n--- suggested descriptions ---")
  for (const t of tools) {
    const r = report.perTool.find((p) => p.name === t.name)
    if (r && r.issues.length) {
      console.log(`\n${t.name}:\n  ${suggestDescription(t)}`)
    }
  }
}
if (report.errors) process.exitCode = 1
