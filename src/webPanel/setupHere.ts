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
 * and the command hides itself. Each asks when it is drawn or run, not once:
 * Obsidian decides "phone" from the window's size, and an iPad in Split View
 * or Slide Over turns into one while it runs. What was set up keeps working
 * there: the files are kept up to date on every device
 * (`manager/web/autoUpdate.ts`), which this does not touch. A tablet, an iPad
 * among them, is not a phone (`Platform.isTablet`) and keeps it all.
 */
import { Platform } from "obsidian";

/** Whether this device offers the Publish to the web panel: not on a phone. */
export function webSetupHere(): boolean {
	return !Platform.isPhone;
}
