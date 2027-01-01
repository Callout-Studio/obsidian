/**
 * settings/declarative/treeUpdater.ts — when the settings tree is rebuilt.
 *
 * Who calls it. The settings tab: every change that the settings pages show
 * (a callout saved, a theme switched, saving paused, …) asks for an update
 * through {@link TreeUpdater.request}.
 *
 * The main idea. Obsidian redraws the open settings page only when the tab
 * calls `update()`, and every `update()` rebuilds every row of that page
 * (docs/internals-docs/34-settings-tab.md). So updates are kept rare,
 * and harmless:
 *
 * - **Coalesced.** Any number of requests before the next frame make one
 *   update, never one per change, and never in the middle of drawing a row
 *   (a request made while a row draws waits for the frame like any other).
 * - **Skipped when nothing shown changed.** The tab gives a signature, one
 *   string that says everything the pages show; an update whose signature is
 *   the one already drawn is skipped, unless the request forces it.
 * - **Held while the user is in the middle of something** a redraw would cut
 *   short: an open menu, an open picker list, a drag. The update waits, tick by
 *   tick, until that is over (or a safety limit passes).
 * - **Delivered even when the settings window is hidden or closed.** A frame
 *   only comes from a visible window, so a timer is the backup. The tree must
 *   be current when the settings open again: opening them draws the last tree
 *   stored, it does not ask for a new one.
 */
import { HELD_SLIDER_CLASS } from "../styleControls";
import type { Scheduler } from "../../utils/elementFrame";

/**
 * How long an update may be held before it runs anyway, so that a menu element
 * that never went away cannot stop updates for good. It is a time and not a
 * count of ticks: a visible window ticks sixty times a second, a hidden one four.
 */
const MAX_HELD_MS = 60_000;

/** What the updater is told by the tab. */
export interface TreeUpdaterOptions {
	/** One string for everything the settings pages show now. */
	signature(): string;
	/** Rebuild the tree and redraw the open page: the tab's own `update()`. */
	update(): void;
	/** Whether the user is in the middle of something a redraw would cut short. */
	isBusy(): boolean;
	/** How to wait for the next chance to run (a frame, with a backup timer). */
	schedule: Scheduler;
}

export class TreeUpdater {
	/** The signature of the tree last drawn; null before the first update. */
	private drawnSignature: string | null = null;
	/** Cancels the wait in progress; null when none is. */
	private cancelWait: (() => void) | null = null;
	/** Whether a waiting request must run even if the signature has not moved. */
	private forced = false;
	/** Since when the waiting update is held; null while it is not. */
	private heldSince: number | null = null;

	constructor(private readonly options: TreeUpdaterOptions) {}

	/**
	 * Ask for an update at the next chance.
	 *
	 * @param force Run it even if the signature has not changed: for a change
	 *   the signature cannot see (an icon finishing its download, say).
	 */
	request(force = false): void {
		this.forced ||= force;
		if (this.cancelWait) return;
		this.cancelWait = this.options.schedule(() => this.tick());
	}

	/**
	 * Note that the tree was just drawn by someone else (the tab opening, or
	 * an `update()` made directly), so the next request compares with it.
	 */
	markDrawn(): void {
		this.drawnSignature = this.options.signature();
	}

	/** Stop any wait in progress (the plugin unloading). */
	dispose(): void {
		this.cancelWait?.();
		this.cancelWait = null;
		this.forced = false;
		this.heldSince = null;
	}

	/** One chance to run: wait again if the user is busy, else update if needed. */
	private tick(): void {
		this.cancelWait = null;
		if (this.options.isBusy()) {
			this.heldSince ??= Date.now();
			if (Date.now() - this.heldSince < MAX_HELD_MS) {
				this.request();
				return;
			}
		}
		this.heldSince = null;
		const signature = this.options.signature();
		const changed = signature !== this.drawnSignature;
		if (!changed && !this.forced) return;
		this.forced = false;
		this.drawnSignature = signature;
		this.options.update();
	}
}

/**
 * The plugin's picker lists, each with the class it wears while closed. (An
 * Obsidian menu has no closed state: it is taken off the page when it closes.)
 */
const PICKER_LISTS = [{ list: "cs-combobox-popup", closed: "cs-combobox-popup-hidden" }];

/**
 * Whether the user is in the middle of something in `doc` that a redraw would
 * cut short: a drag (Obsidian and the plugin both put `is-grabbing` on the
 * body while dragging), an open Obsidian menu, an open picker list, a field of
 * the settings they are typing in, or a slider they hold.
 */
export function interactionInProgress(doc: Document): boolean {
	if (doc.body.hasClass("is-grabbing")) return true;
	if (doc.querySelector(".menu")) return true;
	if (settingsFieldInUse(doc)) return true;
	return PICKER_LISTS.some(({ list, closed }) =>
		Array.from(doc.querySelectorAll(`.${list}`)).some((el) => !el.hasClass(closed)),
	);
}

/**
 * The fields a person types into. A search field is not among them: Obsidian and
 * the plugin keep it through a redraw, and its list has to follow the callouts.
 */
const TYPED_INTO = ":is(input:not([type=search], [type=checkbox], [type=range]), textarea, [contenteditable=true])";

/**
 * Whether someone types in a field on a settings page (a word of the user's own,
 * the style pages' preview editor), or holds a slider. Obsidian keeps a focused
 * *control* row as it is through a redraw, but not a render row, whose field a
 * redraw would take away from under the cursor. A switch or a slider also has
 * the focus after it was used, and then there is nothing to cut short. (Every
 * settings page, sub-pages too, is inside a `.vertical-tab-content`.)
 */
function settingsFieldInUse(doc: Document): boolean {
	const typing = doc.activeElement?.matches(`.vertical-tab-content ${TYPED_INTO}`);
	return typing === true || doc.querySelector(`.vertical-tab-content .${HELD_SLIDER_CLASS}`) !== null;
}
