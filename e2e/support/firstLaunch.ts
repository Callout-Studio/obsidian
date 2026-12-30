import { $ } from "@wdio/globals";
import { press } from "./story";

/** Close the welcome window, which a vault that never had the plugin opens with. */
export async function closeWelcome(): Promise<void> {
	const welcome = $(".cs-welcome-modal");
	await welcome.waitForDisplayed();
	await press(welcome.$(".modal-header-button"));
	await welcome.waitForExist({ reverse: true });
}
