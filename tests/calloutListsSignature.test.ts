/**
 * tests/calloutListsSignature.test.ts — what the callout lists of the settings compare
 * before they are drawn again (settings/sections/calloutListsSignature.ts), while a
 * callout is being edited: a draft that changes its row is seen, and one that the lists
 * leave out is not.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { calloutListsSignature } from "../src/settings/sections/calloutListsSignature";
import { partitionCallouts } from "../src/settings/sections/rowOwnership";
import type { SettingsContext } from "../src/settings/sections/types";
import type { CalloutDefinition } from "../src/types";
import { installFakeDom } from "./support/fakeDom";

// The colors are those of the page: light or dark.
installFakeDom();

/** A registry holding the shipped built-ins and nothing else. */
function builtInsOnly(): CalloutRegistry {
	const registry = new CalloutRegistry();
	registry.load(null);
	return registry;
}

/** A draft of a callout of the user's own, in `accent`. */
function draft(accent: string): CalloutDefinition {
	return {
		id: "in-progress",
		displayName: "In progress",
		icon: { type: "lucide", value: "info" },
		colorLight: accent,
		colorDark: "#88bbee",
		foldable: false,
		defaultFolded: false,
		builtIn: false,
		source: "user",
	};
}

describe("the lists' signature and the callout editor's draft", () => {
	/** The signature the settings tab compares, built as the tab builds it. */
	function signatureOf(registry: CalloutRegistry): string {
		const ctx = { plugin: { registry, settings: registry.settings } } as unknown as SettingsContext;
		const { fromTheme, own, builtIn } = partitionCallouts(ctx);
		return calloutListsSignature(ctx, "Theme", "en", { theme: fromTheme, user: own, builtin: builtIn });
	}

	function withMine(): CalloutRegistry {
		const registry = builtInsOnly();
		registry.add({ ...draft("#336699"), id: "mine", displayName: "Mine" });
		return registry;
	}

	it("moves when a draft standing over a callout changes its row", () => {
		const registry = withMine();
		const before = signatureOf(registry);

		registry.setPreviewDefinition({ ...draft("#cc3300"), id: "mine", displayName: "Mine" });

		assert.notStrictEqual(signatureOf(registry), before, "a recoloured row would be skipped");
	});

	it("stays put while a name is retyped, whose draft the lists leave out", () => {
		const registry = withMine();
		registry.setPreviewDefinition({ ...draft("#336699"), id: "mine-a", displayName: "Mine a" });
		const typing = signatureOf(registry);

		registry.setPreviewDefinition({ ...draft("#336699"), id: "mine-ab", displayName: "Mine ab" });

		assert.strictEqual(signatureOf(registry), typing, "every letter would rebuild the lists");
	});
});
