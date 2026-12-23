/**
 * manager/calloutFields.ts — the fields a callout may leave out.
 *
 * Merging one definition over another keeps every field the new one does not
 * mention. That is right for a change to a few fields, and wrong for a whole new
 * definition, where a missing field means its default.
 */
import type { CalloutDefinition } from "../types";

type OptionalField = {
	[K in keyof CalloutDefinition]-?: undefined extends CalloutDefinition[K] ? K : never;
}[keyof CalloutDefinition];

/** The type asks for every optional field, so a new one that is not here fails the build. */
const LEFT_OUT: Record<OptionalField, undefined> = {
	hideIcon: undefined,
	iconAdjust: undefined,
	iconOffsetX: undefined,
	iconOffsetY: undefined,
	iconSize: undefined,
	bgColorLight: undefined,
	bgColorDark: undefined,
	bgGradient: undefined,
	transparentBg: undefined,
	textColorLight: undefined,
	textColorDark: undefined,
	aliases: undefined,
	paletteId: undefined,
	customized: undefined,
	metadata: undefined,
};

/**
 * `next` in the place of `existing`. An optional field that `next` leaves out is
 * cleared. A field this version does not know, which a newer one wrote, stays.
 */
export function replacedDefinition(existing: CalloutDefinition, next: CalloutDefinition): CalloutDefinition {
	return { ...existing, ...LEFT_OUT, ...next };
}
