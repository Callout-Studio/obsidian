import type { ComboboxRowContract } from "./listboxPopupDom";

export interface ListboxPopupOptions<T> extends ComboboxRowContract<T> {
	/** Rows to offer for `query` — already filtered and ordered by the caller. */
	itemsFor(query: string): readonly T[];
	/** The words the field shows for a committed `item`. */
	labelOf(item: T): string;
	/** A row was chosen — by click or by Enter, never by blur. */
	onCommit(item: T): void;
	/** The highlight moved, or left it (`null`). Must be undoable by `null`. */
	onHighlight?(item: T | null): void;
	/**
	 * A line of plain text closing the list — the source menu's "3 more
	 * libraries available for download". Asked on every rebuild, so it can
	 * follow what changed while the popup was open; an empty string draws
	 * nothing. It is information, not a row: the arrow keys never reach it and
	 * pressing it does nothing.
	 */
	footerNote?(): string;
	/**
	 * The row that creates something, always the last one, after every match
	 * (or *instead of* the empty state when nothing matched). A typed query
	 * gets it unless `taken` says that name exists already, so "blu" offers
	 * Create "blu" under Blue. With `idleLabel` it also ends the full list
	 * while nothing is typed; `onSelect` then gets `""`. It is a real row: the
	 * keyboard reaches it.
	 */
	emptyAction?: {
		label(query: string): string;
		/** The row's words while nothing is typed, such as "New palette". */
		idleLabel?(): string;
		/**
		 * True when the trimmed `query` already names an item in full (case
		 * ignored): creating it again would only make a second one. Absent,
		 * no name counts as taken.
		 */
		taken?(query: string): boolean;
		onSelect(query: string): void;
	};
	/** Accessible name for the field and its search box; emitted through a hidden referenced label. */
	ariaLabel: string;
	/** The search box's grey hint, such as "Search callouts…". Unused without one. */
	placeholder: string;
	/** False for a select-only picker: its list opens with no search box. */
	searchable?: boolean;
}
