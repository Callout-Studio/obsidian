/**
 * utils/importEntry.ts — one callout of an imported file: is it complete and
 * valid, are its names free, and what does it become.
 */
import type { CalloutDefinition, CalloutIcon } from "../types";
import type { CalloutRegistry } from "../manager/CalloutRegistry";
import { MAX_TAG_LENGTH, MAX_TAGS_COUNT } from "../constants";
import { calloutIdentity, normalizeCalloutId } from "./calloutId";
import { sanitizeBgGradient } from "./colorUtils";
import { ICON_ADJUST_LIMITS } from "./iconAdjust";
import { KNOWN_FIELDS, RETIRED_FIELDS } from "./importFields";
import type { PushIssue } from "./importIssue";
import {
	fmt,
	isFiniteNumber,
	isPlainObject,
	validateColor,
	validateIcon,
	validateIconAdjust,
	validateIdString,
	validateMetadata,
	validateNumberRange,
} from "./importFieldChecks";

export type RawEntry = Record<string, unknown>;

/** What the checks worked out on the way, so that it is worked out once. */
export interface CheckedEntry {
	id: string;
	aliases: string[];
	iconAdjust: CalloutDefinition["iconAdjust"];
}

export const MAX_DISPLAY_NAME = 80;

const { offset: OFFSET, size: SIZE } = ICON_ADJUST_LIMITS;

/** Look at every field, so that the report has all the problems at once. */
export function checkEntry(entry: RawEntry, push: PushIssue): CheckedEntry {
	checkRequiredFields(entry, push);
	// Canonicalize (trim, collapse whitespace, lowercase) so imported IDs
	// match the form the editor produces and the vault scanner expects.
	const id = typeof entry.id === "string" ? normalizeCalloutId(entry.id) : "";
	if (typeof entry.id === "string") validateIdString(id, push, "id", entry.id);
	if (typeof entry.displayName === "string") checkDisplayName(entry.displayName.trim(), push);
	if (entry.icon === undefined) missing("icon", push);
	else validateIcon(entry.icon, push);
	checkColors(entry, push);
	const iconAdjust = checkIconAdjust(entry, push);
	const aliases = checkAliases(entry.aliases, id, push);
	checkPaletteId(entry.paletteId, push);
	// `icon` stays required beside `hideIcon`: a no-icon callout still carries
	// the drawing it would show.
	for (const field of ["customized", "transparentBg", "hideIcon"]) {
		if (entry[field] !== undefined) checkBoolean(entry, field, push);
	}
	if (entry.metadata !== undefined) validateMetadata(entry.metadata, push);
	checkUnknownFields(entry, push);
	if (foldedWithoutFold(entry)) {
		push({ level: "warning", field: "defaultFolded", messageKey: "import.warn.defaultFoldedAutofix" });
	}
	return { id, aliases, iconAdjust };
}

function missing(field: string, push: PushIssue): void {
	push({ field, level: "error", messageKey: "import.err.requiredMissing", params: { field } });
}

function checkBoolean(entry: RawEntry, field: string, push: PushIssue): void {
	if (typeof entry[field] === "boolean") return;
	push({ field, level: "error", messageKey: "import.err.boolField", params: { field } });
}

function checkRequiredFields(entry: RawEntry, push: PushIssue): void {
	for (const field of ["id", "displayName"]) if (typeof entry[field] !== "string") missing(field, push);
	for (const field of ["foldable", "defaultFolded"]) checkBoolean(entry, field, push);
}

function checkDisplayName(name: string, push: PushIssue): void {
	if (name.length === 0) {
		push({ field: "displayName", level: "error", messageKey: "import.err.displayNameEmpty" });
	} else if (name.length > MAX_DISPLAY_NAME) {
		push({
			field: "displayName",
			level: "error",
			messageKey: "import.err.displayNameTooLong",
			params: { length: name.length, max: MAX_DISPLAY_NAME },
		});
	}
}

function checkColors(entry: RawEntry, push: PushIssue): void {
	for (const field of ["colorLight", "colorDark"]) validateColor(entry[field], field, push, true);
	for (const field of ["bgColorLight", "bgColorDark", "textColorLight", "textColorDark"]) {
		validateColor(entry[field], field, push, false);
	}
	// Warning-level only: a broken gradient degrades the entry to a solid
	// background instead of blocking the import.
	if (entry.bgGradient !== undefined && sanitizeBgGradient(entry.bgGradient) === null) {
		push({ field: "bgGradient", level: "warning", messageKey: "import.warn.invalidGradient" });
	}
}

function checkIconAdjust(entry: RawEntry, push: PushIssue): CalloutDefinition["iconAdjust"] {
	for (const field of ["iconOffsetX", "iconOffsetY"]) {
		if (entry[field] !== undefined) {
			validateNumberRange(entry[field], field, OFFSET.min, OFFSET.max, push, "import.err.numberRange");
		}
	}
	if (entry.iconSize !== undefined) {
		validateNumberRange(entry.iconSize, "iconSize", SIZE.min, SIZE.max, push, "import.err.iconSizeRange");
	}
	return entry.iconAdjust === undefined ? undefined : validateIconAdjust(entry.iconAdjust, push).value;
}

/** The aliases that are valid, in the spelling the editor would give them. */
function checkAliases(raw: unknown, id: string, push: PushIssue): string[] {
	if (raw === undefined) return [];
	if (!Array.isArray(raw)) {
		push({ field: "aliases", level: "error", messageKey: "import.err.aliasesNotArray" });
		return [];
	}
	const aliases: string[] = [];
	const seen = new Set(id ? [calloutIdentity(id)] : []);
	raw.forEach((alias: unknown, i) => {
		const field = `aliases[${i}]`;
		if (typeof alias !== "string") {
			push({ field, level: "error", messageKey: "import.err.aliasNotString" });
			return;
		}
		const value = normalizeCalloutId(alias);
		if (!validateIdString(value, push, field, alias)) return;
		const identity = calloutIdentity(value);
		if (seen.has(identity)) {
			push({ field, level: "error", messageKey: "import.err.aliasDup", params: { value } });
			return;
		}
		seen.add(identity);
		aliases.push(value);
	});
	const count = (id ? 1 : 0) + aliases.length;
	if (count > MAX_TAGS_COUNT) {
		push({
			field: "aliases",
			level: "error",
			messageKey: "import.err.tooManyIds",
			params: { count, max: MAX_TAGS_COUNT },
		});
	}
	return aliases;
}

/**
 * Shape only. An id naming a palette this vault does not have is NOT an issue:
 * the colors are baked into the entry, so the link is inert until that palette
 * exists — exactly the state `paletteId`'s doc describes for a palette the user
 * deleted. It usually arrives in the same file's `settings.customPalettes`
 * anyway.
 */
function checkPaletteId(raw: unknown, push: PushIssue): void {
	if (raw === undefined) return;
	const paletteId = typeof raw === "string" ? raw.trim() : "";
	if (paletteId.length > 0 && paletteId.length <= MAX_TAG_LENGTH) return;
	push({
		field: "paletteId",
		level: "error",
		messageKey: "import.err.paletteIdInvalid",
		params: { value: fmt(raw) },
	});
}

function checkUnknownFields(entry: RawEntry, push: PushIssue): void {
	const unknown = Object.keys(entry).filter((key) => !KNOWN_FIELDS.has(key) && !RETIRED_FIELDS.has(key));
	if (unknown.length === 0) return;
	push({ level: "warning", messageKey: "import.warn.unknownFields", params: { fields: unknown.join(", ") } });
}

/** `defaultFolded` says nothing about a callout that does not fold. */
const foldedWithoutFold = (entry: RawEntry): boolean => entry.foldable === false && entry.defaultFolded === true;

/**
 * Two callouts of one file must not share a name. By identity: `banner icon`
 * and `banner-icon` are one callout. `taken` maps each identity to the place of
 * the entry that has it.
 */
export function checkFreeInFile(
	{ id, aliases }: CheckedEntry,
	index: number,
	taken: Map<string, number>,
	push: PushIssue,
): void {
	const names = [id, ...aliases];
	const clashes = names.filter((name) => taken.has(calloutIdentity(name)));
	for (const name of clashes) {
		push({
			field: name === id ? "id" : "aliases",
			level: "error",
			messageKey: "import.err.duplicateInFile",
			params: { value: name, first: taken.get(calloutIdentity(name))! + 1 },
		});
	}
	if (clashes.length === 0) for (const name of names) taken.set(calloutIdentity(name), index);
}

/** An alias must not belong to another callout of this vault, in any spelling. */
export function checkFreeInVault({ id, aliases }: CheckedEntry, registry: CalloutRegistry, push: PushIssue): void {
	for (const alias of aliases) {
		const conflict = registry.findByIdentity(alias);
		if (!conflict || conflict.source === "theme" || calloutIdentity(conflict.id) === calloutIdentity(id)) continue;
		push({
			field: "aliases",
			level: "error",
			messageKey: "import.err.aliasConflict",
			params: { value: alias, other: conflict.id },
		});
	}
}

/** The callout an entry becomes. Only for an entry that passed every check. */
export function definitionFromEntry(
	entry: RawEntry,
	{ id, aliases, iconAdjust }: CheckedEntry,
	registry: CalloutRegistry,
): CalloutDefinition {
	// A file can carry a customized built-in (see `getExportableDefinitions`).
	// Landing that as a new user callout would leave the real built-in untouched
	// and put a duplicate row beside it, so keep the identity the registry
	// already has. By identity, so a backup from a vault that spelled the type
	// `banner-icon` does not land as a second row. ID matches only: a row merely
	// carrying this spelling as an ALIAS is another callout.
	const found = registry.findByIdentity(id);
	const target =
		found && found.source !== "theme" && calloutIdentity(found.id) === calloutIdentity(id) ? found : undefined;
	const isBuiltIn = target?.builtIn === true;

	const def: CalloutDefinition = {
		// The existing row keeps its spelling; an import renames nothing.
		id: target?.id ?? id,
		displayName: (entry.displayName as string).trim(),
		icon: iconFromEntry(entry.icon as RawEntry),
		colorLight: entry.colorLight as string,
		colorDark: entry.colorDark as string,
		foldable: entry.foldable as boolean,
		defaultFolded: !foldedWithoutFold(entry) && (entry.defaultFolded as boolean),
		builtIn: isBuiltIn,
		source: isBuiltIn ? "builtin" : "user",
		...backgroundFromEntry(entry),
		// `true` or absent, never `false`, which `CalloutRegistry.isModified`
		// would read as an edit of a built-in.
		hideIcon: entry.hideIcon === true ? true : undefined,
	};
	if (typeof entry.textColorLight === "string") def.textColorLight = entry.textColorLight;
	if (typeof entry.textColorDark === "string") def.textColorDark = entry.textColorDark;
	if (iconAdjust) def.iconAdjust = iconAdjust;
	if (isFiniteNumber(entry.iconOffsetX)) def.iconOffsetX = entry.iconOffsetX;
	if (isFiniteNumber(entry.iconOffsetY)) def.iconOffsetY = entry.iconOffsetY;
	if (isFiniteNumber(entry.iconSize)) def.iconSize = entry.iconSize;
	if (aliases.length > 0) def.aliases = aliases;
	if (typeof entry.paletteId === "string") def.paletteId = entry.paletteId.trim();
	// Built-ins use authored fields to identify their edits, matching
	// what the editor writes — see CalloutEditorSave's `customized`.
	if (!isBuiltIn && entry.customized === true) def.customized = true;
	if (isPlainObject(entry.metadata)) {
		// Literal metadata names must survive, including __proto__. Ordinary
		// indexed assignment would invoke the inherited prototype setter.
		def.metadata = Object.fromEntries(Object.entries(entry.metadata as Record<string, string>));
	}
	return def;
}

function iconFromEntry(raw: RawEntry): CalloutIcon {
	const icon: CalloutIcon = { type: raw.type as CalloutIcon["type"], value: (raw.value as string).trim() };
	if (icon.type === "material") {
		if (typeof raw.style === "string") icon.style = raw.style as CalloutIcon["style"];
		if (typeof raw.weight === "number") icon.weight = raw.weight;
	}
	// Only for "image": the flag is the *callout's* choice about the user's own
	// picture, and validateIcon already warned that it means nothing on any
	// other pack.
	if (icon.type === "image" && typeof raw.recolor === "boolean") icon.recolor = raw.recolor;
	return icon;
}

/**
 * Transparency is a background of its own, exactly as in
 * `performCalloutEditorSave` and `bakePaletteColors`: an entry that has both it
 * and colors (hand-edited, or from a vault an old version damaged) comes in
 * without the colors.
 */
function backgroundFromEntry(
	entry: RawEntry,
): Pick<CalloutDefinition, "bgColorLight" | "bgColorDark" | "bgGradient" | "transparentBg"> {
	if (entry.transparentBg === true) {
		return { bgColorLight: undefined, bgColorDark: undefined, bgGradient: undefined, transparentBg: true };
	}
	return {
		bgColorLight: typeof entry.bgColorLight === "string" ? entry.bgColorLight : undefined,
		bgColorDark: typeof entry.bgColorDark === "string" ? entry.bgColorDark : undefined,
		bgGradient: sanitizeBgGradient(entry.bgGradient) ?? undefined,
		transparentBg: undefined,
	};
}
