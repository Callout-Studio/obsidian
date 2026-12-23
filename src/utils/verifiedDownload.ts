/**
 * utils/verifiedDownload.ts — fetching a file whose exact bytes the build knows.
 *
 * Icon packs and translations are published with the plugin, and their size and
 * SHA-256 are compiled into it. So an answer is either that file or it is thrown
 * away, whether it came from a hacked CDN, a hotel's login page or a connection
 * that broke in the middle.
 */
import type { TaskScope } from "./TaskScope";
import { sha256Hex } from "./sha256Hex";

export interface ExactFile {
	bytes: number;
	sha256: string;
}

export async function isExactText(text: string, expected: ExactFile): Promise<boolean> {
	const bytes = new TextEncoder().encode(text);
	return bytes.byteLength === expected.bytes && (await sha256Hex(bytes)) === expected.sha256;
}

export interface VerifiedDownload {
	/** What is being fetched, for the console. */
	label: string;
	/** Tried in this order, until one has the file. */
	urls: readonly string[];
	expected: ExactFile;
	/** `requestUrl` cannot be aborted, so this is all that ends a request that hangs. */
	timeoutMs: number;
	/** The caller's own `requestUrl`: the files that use the network are a list in the README. */
	request: (url: string) => Promise<{ text: string }>;
	/** Put the text to use. False sends the search on to the next address. */
	accept: (text: string, url: string) => boolean;
}

/** The text that was accepted, or null when no address had it or the scope was destroyed. */
export async function downloadVerified(scope: TaskScope, download: VerifiedDownload): Promise<string | null> {
	const { label, expected } = download;
	let lastError: unknown;
	for (const url of download.urls) {
		if (scope.destroyed) return null;
		try {
			const text = await requestText(scope, download, url);
			const exact = !scope.destroyed && (await isExactText(text, expected));
			if (scope.destroyed) return null;
			if (!exact) console.warn(`[CalloutStudio] ${label} from ${url} is not the expected file`);
			else if (download.accept(text, url)) return text;
		} catch (e) {
			lastError = e;
		}
	}
	if (!scope.destroyed) console.warn(`[CalloutStudio] ${label} download failed`, lastError);
	return null;
}

async function requestText(scope: TaskScope, { request, timeoutMs }: VerifiedDownload, url: string): Promise<string> {
	let timer = 0;
	const timeout = new Promise<never>((_, reject) => {
		timer = window.setTimeout(() => reject(new Error(`timed out after ${timeoutMs}ms`)), timeoutMs);
	});
	try {
		return (await scope.wait(Promise.race([request(url), timeout]))).text;
	} finally {
		window.clearTimeout(timer);
	}
}
