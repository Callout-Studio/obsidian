/**
 * tests/calloutSearch.test.ts — how well a callout matches what was typed; the best match is listed first.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { matchRank } from "../src/utils/calloutSearch";
import type { CalloutDefinition } from "../src/types";

describe("matchRank", () => {
	const abstract = { id: "abstract", displayName: "Overview", aliases: ["Summary"] } as CalloutDefinition;
	for (const [query, rank] of [
		["overview", 0],
		["abstract", 0],
		["summary", 0],
		["over", 1],
		["abs", 2],
		["sum", 2],
		["mm", 3],
	] as const) {
		it(query, () => assert.strictEqual(matchRank(abstract, query), rank));
	}
});
