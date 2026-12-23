/**
 * utils/importFieldChecks.ts — what one field of an imported callout may hold.
 *
 * Each check reports what is wrong through `push`, and says whether the field
 * can be used. A field that cannot be used always has an issue of level "error".
 */
import type { CalloutDefinition, CalloutIcon, CalloutRenderRole, IconAdjust } from "../types";
import { CALLOUT_RENDER_ROLES } from "../types";
import { MAX_TAG_LENGTH, RESERVED_DEMO_IDS } from "../constants";
import { ICON_PACK_IDS } from "../icons/registry";
import { ICON_ADJUST_LIMITS } from "./iconAdjust";
import { KNOWN_ICON_FIELDS } from "./importFields";
import type { PushIssue } from "./importIssue";

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
// IDs may contain normal spaces (multi-word labels). Still reject pipes,
// brackets, and non-space whitespace (tabs / line breaks).
const ID_BAD_CHAR_RE = /[|\][\t\n\r]/;
// Derived from the pack registry rather than written out, so adding a pack can
// never leave the validator rejecting icons the plugin itself produces.
const VALID_ICON_TYPES = new Set<string>(ICON_PACK_IDS);
const VALID_MATERIAL_STYLES = new Set(["outlined", "filled", "rounded", "sharp"]);
export function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}
	const proto: unknown = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}

/** Safe value formatter for issue messages — never invokes default `[object Object]` toString. */
export function fmt(value: unknown): string {
	if (value === null) return "null";
	if (value === undefined) return "undefined";
	if (typeof value === "string") return value;
	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
		return String(value);
	}
	try {
		return JSON.stringify(value) ?? "";
	} catch {
		return typeof value;
	}
}

export function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

/**
 * The id rules, shared with the Admonition importer rather than restated there:
 * a type name from another plugin has to clear exactly the same bar as one from
 * our own export file, and two copies of these limits would drift.
 *
 * `raw` is the value as the file spelled it, before normalizeCalloutId ran. The
 * character checks need it: normalization drops `|metadata` and folds tabs and
 * line breaks into spaces, so running them on the canonical form would pass
 * anything. Defaults to `id` for callers that never had a separate raw value.
 *
 * A `|` is rejected rather than accepted-and-stripped on purpose. `note|purple`
 * is the `note` callout carrying metadata, so importing that entry as `note`
 * would repaint the reader's real `note` with a style they never chose — and
 * every metadata value in the file would collide on the same base id. Skipping
 * the entry is what the importer already did before the pipe was understood.
 */
export function validateIdString(id: string, push: PushIssue, field: string, raw: string = id): boolean {
	let ok = true;
	if (id.length === 0) {
		push({ field, level: "error", messageKey: "import.err.idEmpty" });
		return false;
	}
	if (id.length > MAX_TAG_LENGTH) {
		push({
			field,
			level: "error",
			messageKey: "import.err.idTooLong",
			params: { value: id, max: MAX_TAG_LENGTH, length: id.length },
		});
		ok = false;
	}
	// The preview-only ids reach `getAll()` by design, so an imported row under
	// one would restyle the vault permanently — from a list that never shows it.
	if (RESERVED_DEMO_IDS.has(id)) {
		push({
			field,
			level: "error",
			messageKey: "import.err.idReserved",
			params: { value: id },
		});
		ok = false;
	}
	if (raw.includes("|")) {
		push({
			field,
			level: "error",
			messageKey: "import.err.idMetadata",
			params: { value: raw, id },
		});
		ok = false;
	} else if (ID_BAD_CHAR_RE.test(raw)) {
		push({
			field,
			level: "error",
			messageKey: "import.err.idBadChar",
			params: { value: raw },
		});
		ok = false;
	}
	return ok;
}

export function validateIcon(icon: unknown, push: PushIssue): icon is CalloutIcon {
	if (!isPlainObject(icon)) {
		push({
			field: "icon",
			level: "error",
			messageKey: "import.err.iconNotObject",
		});
		return false;
	}
	let ok = true;
	const type = icon.type;
	if (typeof type !== "string" || !VALID_ICON_TYPES.has(type)) {
		push({
			field: "icon.type",
			level: "error",
			messageKey: "import.err.iconTypeInvalid",
			params: { value: fmt(type), types: ICON_PACK_IDS.join(", ") },
		});
		ok = false;
	}
	const value = icon.value;
	if (typeof value !== "string" || value.trim().length === 0) {
		push({
			field: "icon.value",
			level: "error",
			messageKey: "import.err.iconValueEmpty",
		});
		ok = false;
	} else if (value.length > 200) {
		push({
			field: "icon.value",
			level: "error",
			messageKey: "import.err.iconValueTooLong",
			params: { length: value.length },
		});
		ok = false;
	}
	// `style` and `weight` describe Material Symbols and nothing else. On any
	// other pack they are inert leftovers — worth reporting, but not worth
	// failing an otherwise valid import over.
	const isMaterial = type === "material";
	if (icon.style !== undefined) {
		if (!isMaterial) {
			push({
				field: "icon.style",
				level: "warning",
				messageKey: "import.warn.iconFieldIgnored",
				params: { field: "style", type: fmt(type) },
			});
		} else if (typeof icon.style !== "string" || !VALID_MATERIAL_STYLES.has(icon.style)) {
			push({
				field: "icon.style",
				level: "error",
				messageKey: "import.err.materialStyle",
				params: { value: fmt(icon.style) },
			});
			ok = false;
		}
	}
	if (icon.weight !== undefined) {
		const w = icon.weight;
		if (!isMaterial) {
			push({
				field: "icon.weight",
				level: "warning",
				messageKey: "import.warn.iconFieldIgnored",
				params: { field: "weight", type: fmt(type) },
			});
		} else if (!isFiniteNumber(w) || !Number.isInteger(w) || w < 100 || w > 700 || w % 100 !== 0) {
			push({
				field: "icon.weight",
				level: "error",
				messageKey: "import.err.materialWeight",
				params: { value: fmt(w) },
			});
			ok = false;
		}
	}
	// `recolor` is the same shape of leftover for every pack but "image": inert
	// where it does not belong, so worth saying, not worth failing over.
	if (icon.recolor !== undefined) {
		if (type !== "image") {
			push({
				field: "icon.recolor",
				level: "warning",
				messageKey: "import.warn.iconRecolorIgnored",
				params: { type: fmt(type) },
			});
		} else if (typeof icon.recolor !== "boolean") {
			push({
				field: "icon.recolor",
				level: "error",
				messageKey: "import.err.iconRecolorInvalid",
				params: { value: fmt(icon.recolor) },
			});
			ok = false;
		}
	}
	const unknown = Object.keys(icon).filter((k) => !KNOWN_ICON_FIELDS.has(k));
	if (unknown.length > 0) {
		push({
			field: "icon",
			level: "warning",
			messageKey: "import.warn.unknownFields",
			params: { fields: unknown.join(", ") },
		});
	}
	return ok;
}

export function validateColor(value: unknown, field: string, push: PushIssue, required: boolean): boolean {
	if (value === undefined || value === null) {
		if (required) {
			push({
				field,
				level: "error",
				messageKey: "import.err.requiredMissing",
				params: { field },
			});
			return false;
		}
		return true;
	}
	if (typeof value !== "string" || !HEX_COLOR_RE.test(value)) {
		push({
			field,
			level: "error",
			messageKey: "import.err.colorInvalid",
			params: { field, value: fmt(value) },
		});
		return false;
	}
	return true;
}

export function validateNumberRange(
	value: unknown,
	field: string,
	min: number,
	max: number,
	push: PushIssue,
	messageKey: string,
): boolean {
	if (!isFiniteNumber(value) || value < min || value > max) {
		push({
			field,
			level: "error",
			messageKey,
			params: { field, value: fmt(value), min, max },
		});
		return false;
	}
	return true;
}

/**
 * Validate the per-role `iconAdjust` map into a sanitized value.
 *
 * Ranges come from `ICON_ADJUST_LIMITS` — the same constant the editor's
 * sliders are built from — so an imported file can never carry a value the UI
 * has no way to represent or undo. Issues name the exact control
 * (`iconAdjust.heading.offsetX`), and an unrecognized role is dropped with the
 * same "unknown field ignored" warning the top-level field check uses, rather
 * than failing the whole entry over a key a future version may well define.
 *
 * Absent fields are left absent: `resolveIconAdjust` falls those back to the
 * flat legacy trio, which is what makes a partial entry meaningful.
 */
export function validateIconAdjust(
	value: unknown,
	push: PushIssue,
): { ok: boolean; value: CalloutDefinition["iconAdjust"] } {
	if (!isPlainObject(value)) {
		push({
			field: "iconAdjust",
			level: "error",
			messageKey: "import.err.iconAdjustShape",
		});
		return { ok: false, value: undefined };
	}

	const { offset, size } = ICON_ADJUST_LIMITS;
	const numericFields: {
		key: keyof IconAdjust;
		min: number;
		max: number;
		messageKey: string;
	}[] = [
		{
			key: "offsetX",
			min: offset.min,
			max: offset.max,
			messageKey: "import.err.numberRange",
		},
		{
			key: "offsetY",
			min: offset.min,
			max: offset.max,
			messageKey: "import.err.numberRange",
		},
		{
			key: "size",
			min: size.min,
			max: size.max,
			messageKey: "import.err.iconSizeRange",
		},
	];

	const out: Partial<Record<CalloutRenderRole, IconAdjust>> = {};
	let ok = true;

	for (const [role, raw] of Object.entries(value)) {
		if (!CALLOUT_RENDER_ROLES.includes(role as CalloutRenderRole)) {
			push({
				field: "iconAdjust",
				level: "warning",
				messageKey: "import.warn.unknownFields",
				params: { fields: `iconAdjust.${role}` },
			});
			continue;
		}
		if (!isPlainObject(raw)) {
			push({
				field: `iconAdjust.${role}`,
				level: "error",
				messageKey: "import.err.iconAdjustShape",
			});
			ok = false;
			continue;
		}

		const clean: IconAdjust = {};
		for (const { key, min, max, messageKey } of numericFields) {
			const field = raw[key];
			if (field === undefined) continue;
			if (!validateNumberRange(field, `iconAdjust.${role}.${key}`, min, max, push, messageKey)) {
				ok = false;
				continue;
			}
			clean[key] = field as number;
		}
		if (Object.keys(clean).length > 0) {
			out[role as CalloutRenderRole] = clean;
		}
	}

	return {
		ok,
		value: Object.keys(out).length > 0 ? out : undefined,
	};
}

export function validateMetadata(value: unknown, push: PushIssue): boolean {
	if (!isPlainObject(value)) {
		push({
			field: "metadata",
			level: "error",
			messageKey: "import.err.metadataShape",
		});
		return false;
	}
	for (const [k, v] of Object.entries(value)) {
		if (typeof v !== "string") {
			push({
				field: `metadata.${k}`,
				level: "error",
				messageKey: "import.err.metadataShape",
			});
			return false;
		}
	}
	return true;
}
