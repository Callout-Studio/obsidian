/**
 * manager/css/cssText.ts — the shapes a generated rule is written in, for the
 * files here that write whole blocks of them.
 */

/** A rule from its selector and declaration lines. */
export const rule = (selector: string, props: readonly string[]): string => `${selector} {\n${props.join("\n")}\n}`;

/** One nested block: a long selector written once, the rules under it inside. */
export const nest = (outer: string, rules: readonly string[]): string =>
	`${outer} {\n${rules.filter(Boolean).join("\n\n")}\n}`;
