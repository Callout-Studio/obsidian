/**
 * tests/support/asObsidian.ts — playing an older Obsidian.
 *
 * The plugin asks `requireApiVersion` where two versions of Obsidian draw a
 * callout differently. In the suites the answer is "newer than anything asked
 * about" (`obsidianStub.ts`); this gives the answer of one version instead.
 */

/** The last version that starts a callout's text under its icon, and the first that does not. */
export const TEXT_UNDER_ICON = "1.15.1";
export const TEXT_UNDER_TITLE = "1.16.0";

/** Run `play` as if the app were Obsidian `version`. */
export function asObsidian<T>(version: string, play: () => T): T {
	const globals = globalThis as { __CS_API_VERSION__?: string };
	globals.__CS_API_VERSION__ = version;
	try {
		return play();
	} finally {
		delete globals.__CS_API_VERSION__;
	}
}
