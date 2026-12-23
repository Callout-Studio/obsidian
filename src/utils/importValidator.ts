/**
 * utils/importValidator.ts — Validates JSON callout data before import.
 *
 * Reads a raw JSON value as an export of this plugin and returns the callouts
 * that can be imported, beside a list of problems (errors + warnings), so the
 * ImportReportModal can show the user exactly what was wrong before committing
 * anything. What one callout must look like is in `importEntry.ts`.
 */
import type { CalloutDefinition, PluginSettings } from "../types";
import type { CalloutRegistry } from "../manager/CalloutRegistry";
import { EXPORT_FORMAT_ID } from "../manager/CalloutRegistry";
import { FALLBACK_ICON } from "../constants";
import { createIconNameCheck } from "../icons/nameCheck";
import { checkEntry, checkFreeInFile, checkFreeInVault, definitionFromEntry } from "./importEntry";
import { isPlainObject } from "./importFieldChecks";
import type { EntryIssue, ValidationIssue } from "./importIssue";
import { sanitizeImportedSettings } from "./settingsValidator";
import { assertImportStructure, ImportLimitError } from "./importLimits";
import { userImagesFitResourceBudget } from "./userImages";
import { mergeById } from "./mergeById";

export interface ValidationResult {
	/** Sanitized, safe-to-import callout definitions (only fully valid entries). */
	validDefs: CalloutDefinition[];
	/** All issues across the file (errors AND warnings). */
	issues: ValidationIssue[];
	/** True when the top-level structure is unusable (e.g. not an array). */
	fatal: boolean;
	/**
	 * Sanitized plugin settings from a v2 export envelope, if present.
	 * `undefined` for legacy flat-array files (which carry no settings).
	 */
	settings?: PluginSettings;
}

/** A callout that can be imported, and its place in the file, which the report groups by. */
interface ImportedCallout {
	def: CalloutDefinition;
	index: number;
}

function deriveLabel(raw: Record<string, unknown> | null, index: number): string {
	if (raw) {
		const id = typeof raw.id === "string" ? raw.id.trim() : "";
		if (id) return id;
		const name = typeof raw.displayName === "string" ? raw.displayName.trim() : "";
		if (name) return name;
	}
	return `#${index + 1}`;
}

/**
 * Validate an import payload. Accepts BOTH shapes:
 * - Legacy: a flat `CalloutDefinition[]` array (callouts only).
 * - v2: an object envelope `{ format, formatVersion, callouts, settings }`
 *   carrying callouts AND full plugin settings.
 */
export async function validateImportPayload(raw: unknown, registry: CalloutRegistry): Promise<ValidationResult> {
	try {
		assertImportStructure(raw);
	} catch (error) {
		if (!(error instanceof ImportLimitError)) throw error;
		return {
			validDefs: [],
			fatal: true,
			issues: [{ index: -1, entryLabel: "", level: "error", messageKey: error.messageKey }],
		};
	}
	// v2 object envelope.
	if (isPlainObject(raw) && !Array.isArray(raw)) {
		const looksLikeV2 =
			raw.format === EXPORT_FORMAT_ID || typeof raw.formatVersion === "number" || Array.isArray(raw.callouts);
		if (!looksLikeV2) {
			return {
				validDefs: [],
				issues: [
					{
						index: -1,
						entryLabel: "",
						level: "error",
						messageKey: "import.err.notRecognized",
					},
				],
				fatal: true,
			};
		}
		const calloutsRaw = raw.callouts;
		const base = Array.isArray(calloutsRaw)
			? validateCalloutArray(calloutsRaw, registry)
			: { callouts: [], issues: [] };
		const settingsResult = sanitizeImportedSettings(raw.settings);
		const incomingImages = settingsResult.settings?.userImages ?? [];
		if (
			incomingImages.length &&
			!userImagesFitResourceBudget(mergeById(registry.getUserImages(), incomingImages))
		) {
			return {
				validDefs: [],
				fatal: true,
				issues: [
					{
						index: -1,
						entryLabel: "",
						field: "settings.userImages",
						level: "error",
						messageKey: "import.err.imageBudget",
					},
				],
			};
		}
		return {
			validDefs: base.callouts.map(({ def }) => def),
			issues: [
				...base.issues,
				...settingsResult.issues,
				...missingImageIssues(base.callouts, settingsResult.settings, registry),
				...(await unknownIconNameIssues(base.callouts)),
			],
			fatal: false,
			settings: settingsResult.settings ?? undefined,
		};
	}

	// Legacy flat array.
	if (!Array.isArray(raw)) {
		return {
			validDefs: [],
			issues: [
				{
					index: -1,
					entryLabel: "",
					level: "error",
					messageKey: "import.err.notRecognized",
				},
			],
			fatal: true,
		};
	}

	const base = validateCalloutArray(raw, registry);
	return {
		validDefs: base.callouts.map(({ def }) => def),
		issues: [
			...base.issues,
			...missingImageIssues(base.callouts, undefined, registry),
			...(await unknownIconNameIssues(base.callouts)),
		],
		fatal: false,
	};
}

/**
 * Replace icons whose name exists in no pack, and say so.
 *
 * A name is not checked while the entry is validated because the check is
 * async — the packs' search indexes are decoded on demand — and it is not worth
 * failing an entry over: every other property of the callout is fine, so the
 * repair is to draw *something* and tell the user which name was wrong, rather
 * than to refuse the import or to store a name that renders as an empty square.
 *
 * Mutates the already-sanitized defs in place; they exist only to be handed to
 * the registry, and the modal that shows these issues can still cancel.
 */
async function unknownIconNameIssues(callouts: readonly ImportedCallout[]): Promise<ValidationIssue[]> {
	if (callouts.length === 0) return [];
	const nameExists = await createIconNameCheck(callouts.map(({ def }) => def.icon));

	const issues: ValidationIssue[] = [];
	callouts.forEach(({ def, index }) => {
		if (nameExists(def.icon)) return;
		issues.push({
			index,
			entryLabel: def.displayName || def.id,
			field: "icon.value",
			level: "warning",
			messageKey: "import.warn.iconNameUnknown",
			params: { value: def.icon.value, type: def.icon.type },
		});
		def.icon = { ...FALLBACK_ICON };
	});
	return issues;
}

/**
 * Warn about callouts whose picture did not travel with them.
 *
 * An export carries the user's pictures inside its settings, so this normally
 * finds nothing. It fires when someone hand-edits a file, or exports the
 * callouts of one vault and pastes them beside another vault's settings — and
 * without it those callouts would simply arrive blank with no explanation.
 *
 * A picture this vault already holds is fine: the id is all that is needed, and
 * re-importing a callout onto the device that first made the picture is the
 * ordinary case.
 */
function missingImageIssues(
	callouts: readonly ImportedCallout[],
	imported: PluginSettings | null | undefined,
	registry: CalloutRegistry,
): ValidationIssue[] {
	const available = new Set<string>([
		...(imported?.userImages ?? []).map((image) => image.id),
		...registry.getUserImages().map((image) => image.id),
	]);

	const issues: ValidationIssue[] = [];
	callouts.forEach(({ def, index }) => {
		if (def.icon.type !== "image") return;
		if (available.has(def.icon.value)) return;
		issues.push({
			index,
			entryLabel: def.displayName || def.id,
			field: "icon.value",
			level: "warning",
			messageKey: "import.warn.imageMissing",
		});
	});
	return issues;
}

/**
 * Validate a flat array of raw callout entries into safe CalloutDefinitions,
 * collecting every issue (never bailing early) so the report modal can show
 * the full picture in one pass.
 */
function validateCalloutArray(
	raw: unknown[],
	registry: CalloutRegistry,
): { callouts: ImportedCallout[]; issues: ValidationIssue[] } {
	const issues: ValidationIssue[] = [];
	const callouts: ImportedCallout[] = [];
	const taken = new Map<string, number>();

	raw.forEach((value, index) => {
		const entry = isPlainObject(value) ? value : null;
		const own: EntryIssue[] = [];
		const push = (issue: EntryIssue): void => void own.push(issue);
		const passed = (): boolean => !own.some((issue) => issue.level === "error");

		if (!entry) {
			push({ level: "error", messageKey: "import.err.entryNotObject" });
		} else {
			const checked = checkEntry(entry, push);
			if (passed()) checkFreeInFile(checked, index, taken, push);
			if (passed()) checkFreeInVault(checked, registry, push);
			if (passed()) callouts.push({ def: definitionFromEntry(entry, checked, registry), index });
		}
		const entryLabel = deriveLabel(entry, index);
		issues.push(...own.map((issue) => ({ ...issue, index, entryLabel })));
	});

	return { callouts, issues };
}
