import type { CalloutDefinition } from "../../types";
import { getLocale } from "../../i18n";
import { getSortedCalloutIds } from "../../utils/sorting";

/**
 * The row's description: every spelling of the callout, `[!id]`, as code.
 *
 * One line: each id is one unbreakable box, and a space separates them, so the
 * line reads (and copies) as words. A row with more ids than fit shows the ones
 * that fit and a `+N` for the rest, with the hidden ids in the line's tooltip
 * ({@link fitIdsLine}); the browser's own "…" would say neither.
 */
export function renderIdLine(descEl: HTMLElement, def: CalloutDefinition): void {
	const ids = getSortedCalloutIds(def, getLocale());
	ids.forEach((id, index) => {
		if (index > 0) descEl.appendText(" ");
		descEl.createEl("code", { cls: "callout-studio-row-syntax", text: `[!${id}]` });
	});
}
