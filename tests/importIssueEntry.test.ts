import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { validateImportPayload } from "../src/utils/importValidator";

const callout = (id: string, icon: object): object => ({
	id,
	displayName: id,
	icon,
	colorLight: "#123456",
	colorDark: "#654321",
	foldable: false,
	defaultFolded: false,
});

describe("each problem in the import report is under its own callout", () => {
	it("also when a callout before it cannot be imported", async () => {
		// The report groups problems by the callout's place in the file. These two
		// are found after the broken callouts were taken out, and were numbered by
		// what was left: the report showed them under the broken callout, and gave
		// it their name.
		const registry = new CalloutRegistry();
		registry.load(null);
		const file = [
			callout("broken|id", { type: "emoji", value: "📝" }),
			callout("no such icon", { type: "octicons", value: "no-such-icon" }),
			callout("no such picture", { type: "image", value: "no-such-picture" }),
		];
		for (const payload of [file, { formatVersion: 2, callouts: file }]) {
			const { issues } = await validateImportPayload(payload, registry);
			assert.deepEqual(
				issues.map(({ index, entryLabel, messageKey }) => [index, entryLabel, messageKey]).sort(),
				[
					[0, "broken|id", "import.err.idMetadata"],
					[1, "no such icon", "import.warn.iconNameUnknown"],
					[2, "no such picture", "import.warn.imageMissing"],
				],
			);
		}
	});
});
