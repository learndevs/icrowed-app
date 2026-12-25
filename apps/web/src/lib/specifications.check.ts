/** Run: npx tsx src/lib/specifications.check.ts */
import assert from "node:assert/strict";
import { parseSpecBlocks } from "./specifications";

const md = `## Features

- **# Zoom** – 10x
- **Battery:** 5 h
- Input: **100–240V**

Plain words

| Feature | Details |
|---------|---------|
| **Lens** | f/2.2 |

- Only one: value
- Output:
  - 5V`;

assert.deepEqual(
  parseSpecBlocks(md).map((b) => (b.type === "table" ? b.rows : b.markdown.trim())),
  [
    "## Features",
    [["Zoom", "10x"], ["Battery", "5 h"], ["Input", "**100–240V**"]],
    "Plain words",
    [["Lens", "f/2.2"]],
    "- Only one: value\n- Output:\n  - 5V",
  ],
);
// Labels with nested items under them stay lists; a pipe in a sentence is not a table.
assert.equal(parseSpecBlocks("- A: one\n  - x\n- B: two\n  - y").length, 1);
assert.equal(parseSpecBlocks("Sony | Headphones app").length, 1);
assert.deepEqual(parseSpecBlocks(""), []);
assert.deepEqual(parseSpecBlocks("**RAM**: 8 GB\n**Storage**: 256 GB"), [
  { type: "table", head: null, rows: [["RAM", "8 GB"], ["Storage", "256 GB"]] },
]);
console.log("specifications.check ok");
