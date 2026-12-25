/**
 * fix.js — the rewrites tool-schema-lint can make without guessing.
 *
 * Only descriptions are touched. A missing one is filled from the same
 * suggestion `--suggest` prints; an existing one that never names its inputs
 * gets the input hint appended, and the author's wording is kept. Defaults,
 * enums and names are left alone on purpose: picking them is a decision about
 * what the tool should do, not a lint fix.
 */
import { suggestDescription } from "./index.js"

const INPUT_WORDS = /\b(input|argument|param|accepts|requires|with|by|of|for)\b/i

function parts(tool) {
  const schema = tool?.inputSchema || tool?.parameters || {}
  return { properties: schema.properties || {}, required: schema.required || [] }
}

/** Rewrite one tool's description. Returns the tool and what changed. */
export function fixTool(tool) {
  if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
    throw new TypeError("each tool must be an object")
  }
  if (tool.description !== undefined && typeof tool.description !== "string") {
    throw new TypeError(`tool "${tool.name ?? "?"}": description must be a string, got ${typeof tool.description}`)
  }
  const { properties, required } = parts(tool)
  const keys = Object.keys(properties)

  if (!tool.description) {
    const to = suggestDescription(tool)
    const { name, ...rest } = tool
    // `description` reads best next to `name`, not appended at the end.
    const fixed = name === undefined ? { ...tool, description: to } : { name, description: to, ...rest }
    return {
      tool: fixed,
      changes: [{ kind: "add-description", tool: name, from: "", to }],
    }
  }

  if (keys.length && !INPUT_WORDS.test(tool.description)) {
    const hint = required.length
      ? ` Required input: ${required.join(", ")}.`
      : ` Accepts: ${keys.join(", ")}.`
    const to = tool.description.trimEnd() + hint
    return {
      tool: { ...tool, description: to },
      changes: [{ kind: "add-input-hint", tool: tool.name, from: tool.description, to }],
    }
  }

  return { tool, changes: [] }
}

/** Rewrite a whole document, keeping its shape (bare array or `{ tools }`). */
export function fixDocument(data) {
  const list = Array.isArray(data)
    ? data
    : data && Array.isArray(data.tools)
      ? data.tools
      : null
  if (!list) throw new TypeError("expected a tool array, or an object with a `tools` array")

  const changes = []
  const tools = list.map((tool) => {
    const fixed = fixTool(tool)
    changes.push(...fixed.changes)
    return fixed.tool
  })
  return { data: Array.isArray(data) ? tools : { ...data, tools }, changes }
}
