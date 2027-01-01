/**
 * ui/sidebarDrawer.ts — closes the sidebar a view is in, where the sidebar
 * lies over the note: on a phone or tablet it is a drawer.
 *
 * Who calls it. Whatever shows something in the main area at a press in the
 * sidebar: a result of Find callouts (`ui/sidebarNavigation.ts`), and the
 * Publish to the web panel's buttons (`webPanel/siteActions.ts`). Without it
 * the press seems to do nothing, because what it opened is under the drawer.
 *
 * A drawer that is pinned on a tablet stands beside the note, and Obsidian's
 * own `collapse()` leaves it open.
 */
import { Platform, type App, type WorkspaceLeaf } from "obsidian";

/** Close the drawer `origin` is in, as core does when a note gains focus. True when one is now sliding away. */
export function closeSidebarDrawer(app: App, origin: WorkspaceLeaf | undefined): boolean {
	if (!Platform.isMobile || !origin) return false;
	const { leftSplit, rightSplit } = app.workspace;
	const root = origin.getRoot();
	const drawer = root === leftSplit ? leftSplit : root === rightSplit ? rightSplit : null;
	if (!drawer || drawer.collapsed) return false;
	drawer.collapse();
	return true;
}
