/**
 * webPanel/setupHere.ts — whether this device offers to set up Publish to the
 * web: everywhere but a phone.
 *
 * Who calls it. The settings' Website row (`declarative/mainPageGroups.ts`),
 * the settings tab before it looks for a service to offer
 * (`declarative/declarativeSettings.ts`), and the built-in commands
 * (`editor/commands.ts`).
 *
 * The main idea. A site is set up on a computer or a tablet, where the panel
 * stays open in the sidebar beside the windows its steps open. On a phone the
 * sidebar is a drawer that each of those windows covers, and a Quartz site
 * needs a terminal anyway. So a phone offers no way in: the Website row says
 * where to set it up instead of having a button, the settings offer nothing,
 * and the command hides itself. What was set up keeps working there: the files
 * are kept up to date on every device (`manager/web/autoUpdate.ts`), which this
 * does not touch.
 *
 * A phone is the device, not the window. Obsidian lays a window out as a
 * phone's when it is under 600 × 600 (`Platform.isPhone`), so an iPad in Split
 * View or Slide Over is one to it while it runs. The device's own screen
 * (`window.screen`) stays the whole display in any window, so a phone here is
 * both: laid out as a phone, on a screen whose short side is under 600. An
 * iPad, whose shortest is 744, keeps the panel at any width. The answer is
 * asked again, not kept from startup, because a foldable phone changes screens
 * while it runs: the command asks each time it is run, and the settings compare
 * it at each opening (their signature holds it).
 */
import { Platform } from "obsidian";

/**
 * The short side, in CSS pixels, below which a screen is a phone's: the 600
 * Obsidian measures the window against, and the smallest width Android calls
 * a tablet's.
 */
const PHONE_SCREEN_BELOW = 600;

/** Whether this device offers the Publish to the web panel: not on a phone. */
export function webSetupHere(): boolean {
	return !(Platform.isPhone && phoneScreen());
}

/** Whether the device's own screen is a phone's, however narrow the window on it. */
function phoneScreen(): boolean {
	const { width, height } = window.screen;
	return Math.min(width, height) < PHONE_SCREEN_BELOW;
}
