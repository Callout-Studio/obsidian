import type { IconPackId } from "../types";
import { PACK_FORMAT } from "./data/packManifest";
import { parsePackFile, type PackFile } from "./packData";

/** Parse validated text without publishing to the shared artwork store. */
export function parseVerifiedPack(id: IconPackId, text: string, source: string): PackFile | null {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		console.warn(`[CalloutStudio] pack "${id}" from ${source} is not JSON`);
		return null;
	}
	const result = parsePackFile(raw, id, PACK_FORMAT);
	if (!result.ok) {
		console.warn(`[CalloutStudio] pack "${id}" from ${source} rejected: ${result.reason}`);
		return null;
	}
	return result.file;
}
