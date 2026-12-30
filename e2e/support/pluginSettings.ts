/**
 * e2e/support/pluginSettings.ts — settings that have no place on the screen any
 * more. They still arrive from older versions and from sync.
 */
import { browser } from "@wdio/globals";
import type { PluginSettings } from "../../src/types";

export type FormSwitch =
	| ["headingCallouts", keyof PluginSettings["headingCallouts"]]
	| ["inlineCallouts", keyof PluginSettings["inlineCallouts"]];

export async function switchForm([form, name]: FormSwitch, on: boolean): Promise<void> {
	await browser.executeObsidian(
		({ plugins }, group, key, value) => {
			Object.assign(plugins.calloutStudio.settings[group], { [key]: value });
			plugins.calloutStudio.refreshCallouts();
		},
		form,
		name,
		on,
	);
}
