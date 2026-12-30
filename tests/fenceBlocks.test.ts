/**
 * tests/fenceBlocks.test.ts — where a fenced block starts and ends, which decides what Wrap takes with it.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { collectFenceBlocks } from "../src/editor/fenceBlocks";
import { asEditor, editor } from "./support/fakeEditor";

/** The blocks of a note, as "kind first-last". */
const blocks = (...lines: string[]): string[] =>
	collectFenceBlocks(asEditor(editor(lines.join("\n")))).map((b) => `${b.kind} ${b.startLine}-${b.endLine}`);

describe("collectFenceBlocks", () => {
	for (const [name, lines, expected] of [
		["code and math, one after the other", ["```js", "a", "```", "", "$$", "x", "$$"], ["code 0-2", "math 4-6"]],
		["the other marker is a line of the code", ["```", "~~~", "$$", "```", "after"], ["code 0-3"]],
		["a code marker is a line of the math", ["$$", "```", "$$", "after"], ["math 0-2"]],
		["a marker quoted deeper is a line of the code", ["> ```", "> > ```", "> ```", "after"], ["code 0-2"]],
		["the block ends with its quote", ["> ```", "> a", "after", "```", "b", "```"], ["code 0-1", "code 3-5"]],
		["a block nobody closed runs to the last line", ["text", "```", "a", "b"], ["code 1-3"]],
		["an empty note has none", [""], []],
	] as const) {
		it(name, () => assert.deepStrictEqual(blocks(...lines), expected));
	}
});
