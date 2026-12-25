/**
 * diff.js — a small unified diff, just enough to show a reviewable JSON change.
 *
 * Not a replacement for `git diff`. The common prefix and suffix are trimmed
 * before the LCS table is built, so the quadratic part only ever covers the
 * lines that actually moved.
 */

function lcs(a, b) {
  const n = a.length
  const m = b.length
  const width = m + 1
  const table = new Int32Array((n + 1) * width)
  for (let i = n - 1; i >= 0; i--) {
    const row = i * width
    const below = row + width
    for (let j = m - 1; j >= 0; j--) {
      table[row + j] =
        a[i] === b[j]
          ? table[below + j + 1] + 1
          : Math.max(table[below + j], table[row + j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push([" ", a[i]])
      i++
      j++
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      ops.push(["-", a[i]])
      i++
    } else {
      ops.push(["+", b[j]])
      j++
    }
  }
  while (i < n) ops.push(["-", a[i++]])
  while (j < m) ops.push(["+", b[j++]])
  return ops
}

function opsFor(a, b) {
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  ) {
    tail++
  }
  const prefix = a.slice(0, head).map((line) => [" ", line])
  const suffix = a.slice(a.length - tail).map((line) => [" ", line])
  const midA = a.slice(head, a.length - tail)
  const midB = b.slice(head, b.length - tail)

  // A pathological pair of huge files is not worth 25M cells of memory:
  // show the changed block as one replacement instead.
  if (midA.length * midB.length > 4_000_000) {
    return [
      ...prefix,
      ...midA.map((line) => ["-", line]),
      ...midB.map((line) => ["+", line]),
      ...suffix,
    ]
  }
  return [...prefix, ...lcs(midA, midB), ...suffix]
}

/**
 * Render a unified diff between two strings.
 * Returns "" when they are identical.
 */
export function unifiedDiff(before, after, { aLabel = "a", bLabel = "b", context = 3 } = {}) {
  if (before === after) return ""
  const a = String(before).split("\n")
  const b = String(after).split("\n")
  const ops = opsFor(a, b)

  let aLine = 1
  let bLine = 1
  for (const op of ops) {
    op.a = aLine
    op.b = bLine
    if (op[0] !== "+") aLine++
    if (op[0] !== "-") bLine++
  }

  const hunks = []
  let i = 0
  while (i < ops.length) {
    while (i < ops.length && ops[i][0] === " ") i++
    if (i >= ops.length) break
    const start = Math.max(0, i - context)
    let end = i
    for (;;) {
      while (end < ops.length && ops[end][0] !== " ") end++
      let next = end
      while (next < ops.length && ops[next][0] === " ") next++
      if (next < ops.length && next - end <= context * 2) end = next
      else break
    }
    const last = Math.min(ops.length, end + context)
    hunks.push(ops.slice(start, last))
    i = last
  }

  const out = [`--- ${aLabel}`, `+++ ${bLabel}`]
  for (const hunk of hunks) {
    const aCount = hunk.filter((op) => op[0] !== "+").length
    const bCount = hunk.filter((op) => op[0] !== "-").length
    const aStart = aCount ? hunk.find((op) => op[0] !== "+").a : hunk[0].a - 1
    const bStart = bCount ? hunk.find((op) => op[0] !== "-").b : hunk[0].b - 1
    out.push(`@@ -${aStart},${aCount} +${bStart},${bCount} @@`)
    for (const op of hunk) out.push(op[0] + op[1])
  }
  return out.join("\n") + "\n"
}
