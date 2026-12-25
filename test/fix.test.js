import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"
import { fixTool, fixDocument } from "../src/fix.js"
import { unifiedDiff } from "../src/diff.js"
import { lintTool, RULES } from "../src/index.js"

const CLI = fileURLToPath(new URL("../bin/tool-schema-lint.js", import.meta.url))

const broken = [
  {
    name: "read_file",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "absolute path" } },
      required: ["path"],
    },
  },
  {
    name: "delete_file",
    description: "Deletes it.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "absolute path" } },
      required: ["path"],
    },
  },
]

function withTempFile(contents, fn) {
  const dir = mkdtempSync(join(tmpdir(), "tool-schema-lint-"))
  const file = join(dir, "tools.json")
  writeFileSync(file, contents)
  try {
    return fn(file, dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function run(args, options = {}) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", ...options })
}

test("a tool without a description gets one", () => {
  const { tool, changes } = fixTool(broken[0])
  assert.equal(changes.length, 1)
  assert.equal(changes[0].kind, "add-description")
  assert.ok(tool.description.length > 0)
  assert.ok(!lintTool(tool).issues.some((i) => i.rule === RULES.MISSING_DESCRIPTION))
})

test("a description that never names its input gets the hint appended", () => {
  const { tool, changes } = fixTool(broken[1])
  assert.equal(changes[0].kind, "add-input-hint")
  assert.equal(tool.description, "Deletes it. Required input: path.")
  assert.ok(!lintTool(tool).issues.some((i) => i.rule === RULES.VAGUE_DESCRIPTION))
})

test("a clean tool is returned untouched", () => {
  const good = {
    name: "read_file",
    description: "Reads a file. Required input: path.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "absolute path" } },
      required: ["path"],
    },
  }
  const { tool, changes } = fixTool(good)
  assert.equal(changes.length, 0)
  assert.equal(tool, good)
})

test("fixDocument keeps the wrapper object and its other keys", () => {
  const { data, changes } = fixDocument({ tools: broken, generated: true })
  assert.equal(data.generated, true)
  assert.equal(data.tools.length, 2)
  assert.equal(changes.length, 2)
  assert.ok(data.tools.every((t) => typeof t.description === "string"))
})

test("unifiedDiff is empty for identical input and marks changes otherwise", () => {
  assert.equal(unifiedDiff("a\nb\n", "a\nb\n"), "")
  const diff = unifiedDiff("a\nb\n", "a\nc\n", { aLabel: "x", bLabel: "y" })
  assert.match(diff, /^--- x$/m)
  assert.match(diff, /^\+\+\+ y$/m)
  assert.match(diff, /^@@ -\d+,\d+ \+\d+,\d+ @@$/m)
  assert.match(diff, /^-b$/m)
  assert.match(diff, /^\+c$/m)
})

test("--fix --dry-run prints the diff and writes nothing", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix", "--dry-run"])
    assert.equal(result.status, 0)
    assert.match(result.stdout, /^--- /m)
    assert.match(result.stdout, /^\+\+\+ /m)
    assert.match(result.stdout, /^\+.*"description"/m)
    assert.match(result.stderr, /dry run/)
    assert.equal(readFileSync(file, "utf8"), original)
    assert.ok(!existsSync(file + ".bak"))
  })
})

test("--fix keeps the original as a backup and writes the fixed file", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 0)
    assert.equal(readFileSync(file + ".bak", "utf8"), original)

    const fixed = JSON.parse(readFileSync(file, "utf8"))
    assert.ok(fixed.every((t) => typeof t.description === "string"))
    assert.equal(fixed[1].description, "Deletes it. Required input: path.")

    const again = run([file, "--fix"])
    assert.equal(again.status, 0)
    assert.match(again.stderr, /no changes/)
  })
})

test("--fix --out writes elsewhere and leaves the source alone", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file, dir) => {
    const target = join(dir, "fixed.json")
    const result = run([file, "--fix", "--out", target])
    assert.equal(result.status, 0)
    assert.equal(readFileSync(file, "utf8"), original)
    assert.ok(!existsSync(file + ".bak"))
    assert.ok(JSON.parse(readFileSync(target, "utf8")).every((t) => t.description))
  })
})

test("--fix tolerates a UTF-8 BOM", () => {
  const original = "\uFEFF" + JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 0)
    assert.equal(readFileSync(file + ".bak", "utf8"), original)
    assert.ok(JSON.parse(readFileSync(file, "utf8")).every((t) => t.description))
    assert.ok(!readFileSync(file, "utf8").startsWith("\uFEFF"))
  })
})

test("--fix keeps the file's own indentation", () => {
  const original = JSON.stringify(broken, null, 4) + "\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 0)
    assert.match(readFileSync(file, "utf8"), /\n {8}"name": "read_file"/)
  })
})

test("--fix reads stdin when given --out", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile("", (file, dir) => {
    const target = join(dir, "fixed.json")
    const result = run(["--stdin", "--fix", "--out", target], { input: original })
    assert.equal(result.status, 0)
    assert.ok(JSON.parse(readFileSync(target, "utf8")).every((t) => t.description))
  })
})

test("--fix --out the same file still keeps a backup", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix", "--out", file])
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readFileSync(file + ".bak", "utf8"), original)
  })
})

test("an existing .bak is never overwritten; the next backup is numbered", () => {
  const original = JSON.stringify(broken, null, 2) + "\n"
  withTempFile(original, (file) => {
    writeFileSync(file + ".bak", "first original")
    const result = run([file, "--fix"])
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readFileSync(file + ".bak", "utf8"), "first original")
    assert.equal(readFileSync(file + ".bak.1", "utf8"), original)
  })
})

test("a non-string description is a clean usage error", () => {
  withTempFile(JSON.stringify([{ name: "x", description: 123 }]), (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 2)
    assert.match(result.stderr, /description must be a string/)
    assert.doesNotMatch(result.stderr, /at .*\.js:/)
  })
})

test("invalid JSON and wrong document shape exit 2 without a stack", () => {
  withTempFile("{not json", (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 2)
    assert.match(result.stderr, /invalid JSON/)
    assert.doesNotMatch(result.stderr, /at .*\.js:/)
  })
  withTempFile(JSON.stringify({ nope: true }), (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 2)
    assert.match(result.stderr, /tools.*array/)
  })
})

test("unknown flags and --dry-run without --fix are usage errors", () => {
  withTempFile(JSON.stringify(broken), (file) => {
    assert.equal(run([file, "--bogus"]).status, 2)
    const result = run([file, "--dry-run"])
    assert.equal(result.status, 2)
    assert.match(result.stderr, /--dry-run only works with --fix/)
  })
})

test("--fix preserves CRLF line endings", () => {
  const original = JSON.stringify(broken, null, 2).replace(/\n/g, "\r\n") + "\r\n"
  withTempFile(original, (file) => {
    const result = run([file, "--fix"])
    assert.equal(result.status, 0, result.stderr)
    const next = readFileSync(file, "utf8")
    assert.ok(next.includes("\r\n"))
    assert.ok(!/(?<!\r)\n/.test(next), "no bare LF")
  })
})
