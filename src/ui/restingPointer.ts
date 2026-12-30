/**
 * ui/restingPointer.ts — tells a mouse that moved over a list from a list that
 * moved under a mouse.
 *
 * Who uses it. The lists where the mouse and the arrow keys share one
 * highlight: ListboxPopup and Quick insert.
 *
 * The problem. A browser says `mouseenter` for the row under the pointer also
 * when nobody touched the mouse: the list opened there, was filtered, or
 * scrolled along with the arrow keys. Taking the highlight on every
 * `mouseenter` gives it back to that row in the middle of a walk with the
 * keyboard, and Enter then chooses the wrong one.
 *
 * So a list calls `rest()` whenever it draws itself or the keyboard moves the
 * highlight, and lets the mouse have the highlight only while `moved` is true:
 * once the pointer really moved over the list, or its wheel turned. Both are
 * heard in the capture phase, before the rows hear of the same move.
 */
export class RestingPointer {
	private hasMoved = false;

	constructor(listEl: HTMLElement) {
		for (const type of ["mousemove", "wheel"]) {
			listEl.addEventListener(type, () => (this.hasMoved = true), { capture: true, passive: true });
		}
	}

	/** Whether the mouse was used on the list since the last `rest()`. */
	get moved(): boolean {
		return this.hasMoved;
	}

	/** What is under the pointer from now on got there without it. */
	rest(): void {
		this.hasMoved = false;
	}
}
