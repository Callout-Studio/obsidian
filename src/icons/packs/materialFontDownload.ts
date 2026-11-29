/** Downloads a Material Symbols webfont from Google, scoped to a plugin lifetime. */
import { requestUrl } from "obsidian";
import type { MaterialFontSession } from "./materialFontSession";

const REQUEST_TIMEOUT_MS = 15_000;
/**
 * Google chooses the font file by user-agent: a browser it knows gets the one
 * variable woff2 with the FILL axis the picker draws with, anything else a
 * static TTF per weight. `requestUrl` sends the platform's own (the native HTTP
 * client's on a phone), so the stylesheet is asked for as a desktop Chrome would.
 */
const BROWSER_USER_AGENT =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const WOFF2_IN_CSS = /url\(["']?(https:\/\/fonts\.gstatic\.com\/[^)"']+?\.woff2)["']?\)/;

/** The font file for one family, or null when it cannot be had. */
export async function downloadMaterialFont(family: string, session: MaterialFontSession): Promise<ArrayBuffer | null> {
	const css = await request(cssUrl(family), session, { "User-Agent": BROWSER_USER_AGENT });
	const url = css && WOFF2_IN_CSS.exec(css.text)?.[1];
	if (!url) return null;
	const font = await request(url, session);
	return font?.arrayBuffer ?? null;
}

/**
 * One request that always ends: null on failure, on a connection that never
 * answers, and once the session is over. `requestUrl` cannot be aborted, so a
 * late answer is simply ignored.
 */
function request(
	url: string,
	session: MaterialFontSession,
	headers?: Record<string, string>,
): Promise<{ text: string; arrayBuffer: ArrayBuffer } | null> {
	if (!session.active) return Promise.resolve(null);
	return new Promise((resolve) => {
		const timer = window.setTimeout(() => finish(null), REQUEST_TIMEOUT_MS);
		const release = session.own(() => finish(null));
		function finish(result: { text: string; arrayBuffer: ArrayBuffer } | null): void {
			window.clearTimeout(timer);
			release();
			resolve(session.active ? result : null);
		}
		requestUrl({ url, headers }).then(finish, () => finish(null));
	});
}

function cssUrl(family: string): string {
	return `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:opsz,wght,FILL,GRAD@24,100..700,0..1,0`;
}
