/**
 * e2e/support/callouts.ts — callouts that arrive without the screen, as from a
 * sync or a scan. For steps that are about something else: a step about adding a
 * callout adds it through the editor, as a user does.
 */
import { browser } from "@wdio/globals";
import type { CalloutDefinition } from "../../src/types";

/** One of the user's own callouts; `aliases` are its other IDs. */
export function ownCallout(id: string, displayName: string, aliases: string[] = []): CalloutDefinition {
	return {
		id,
		displayName,
		aliases,
		icon: { type: "emoji", value: "📌" },
		colorLight: "#336699",
		colorDark: "#88bbee",
		foldable: false,
		defaultFolded: false,
		builtIn: false,
		source: "user",
	};
}

export async function addCallouts(...callouts: CalloutDefinition[]): Promise<void> {
	await browser.executeObsidian(({ plugins }, added) => {
		for (const callout of added) plugins.calloutStudio.registry.add(callout);
	}, callouts);
}

export async function removeCallouts(...ids: string[]): Promise<void> {
	await browser.executeObsidian(({ plugins }, removed) => {
		for (const id of removed) plugins.calloutStudio.registry.remove(id);
	}, ids);
}

export async function changeCallout(id: string, change: Partial<CalloutDefinition>): Promise<void> {
	await browser.executeObsidian(
		({ plugins }, changed, values) => {
			plugins.calloutStudio.registry.update(changed, values);
		},
		id,
		change,
	);
}
