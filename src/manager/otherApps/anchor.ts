/**
 * manager/otherApps/anchor.ts — the address that a callout gets in an app that
 * is not Obsidian.
 *
 * To such an app `[!tip]` is plain text, and a stylesheet cannot see text.
 * Markdown itself can turn it into a link, without a change to the callout: a
 * line that says where `[!tip]` leads, anywhere in the file.
 *
 *     [!tip]: #callout:tip+heading "Tip"
 *
 * A copy of a note for other apps ends with such lines (`noteCopy.ts`), and one
 * stylesheet draws the links as callouts (`stylesheet.ts`). The address is all
 * that the two say to each other, so both take it from here:
 *
 * - `tip` is the callout: its own ID, also where the note writes an alias.
 * - `+heading` is where the note uses it. A stylesheet cannot tell
 *   `## [!tip] Title` from `## About [!tip]`, because it does not see the text
 *   before a link. The copy can, and says so.
 * - `+rtl` means that the name is read from right to left. A stylesheet cannot see
 *   that either.
 * - `=pink`, at the end, is the colour that the metadata names, as in `[!tip|pink]`.
 *
 * The name comes with the link too, as its title. So a callout that is newer
 * than the stylesheet still shows its name.
 */
import { calloutIdentity } from "../../utils/calloutId";

/** No heading of a note has such an address: an app leaves a colon out of a heading's. */
const PREFIX = "#callout:";

/**
 * Where a note uses a callout. `-name` means that the callout has no title of
 * its own there, so its name is shown.
 */
export type CalloutUse = "inline" | "heading" | "heading-name" | "block" | "block-name";

/**
 * A word in letters that no app changes in an address. Any other letter becomes
 * its code, so two different words stay different.
 */
const encode = (word: string): string =>
	word.replace(/[^a-z0-9-]/g, (char) => `.${char.charCodeAt(0).toString(16).padStart(4, "0")}`);

const encodeId = (id: string): string => encode(calloutIdentity(id));

/** What the address says besides the callout and where it is used. */
interface CalloutExtras {
	rtl: boolean;
	/** The colour word, if the metadata has one. */
	color: string | undefined;
}

export const calloutAddress = (id: string, uses: readonly CalloutUse[], { rtl, color }: CalloutExtras): string =>
	`${PREFIX}${encodeId(id)}+${uses.join("+")}${rtl ? "+rtl" : ""}${color ? `=${encode(color)}` : ""}`;

/*
 * The same address, as a stylesheet asks for its parts. `*=` and not `^=`: an app
 * may write the address of the file before it.
 */

/** Any callout. */
export const ANY_CALLOUT = `[href*="${PREFIX}"]`;

/** One callout, by its ID. */
export const oneCallout = (id: string): string => `[href*="${PREFIX}${encodeId(id)}+"]`;

/** A callout that the note uses there. `"heading"` finds `"heading-name"` too. */
export const usedAs = (use: CalloutUse): string => `[href*="+${use}"]`;

/** A callout whose name is read from right to left. */
export const NAMED_RTL = '[href*="+rtl"]';

/** A callout with this colour word. */
export const inColor = (color: string): string => `[href$="=${encode(color)}"]`;
