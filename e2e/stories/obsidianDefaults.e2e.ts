/**
 * e2e/stories/obsidianDefaults.e2e.ts — how Obsidian draws a callout without the plugin,
 * written down. A callout that nobody changed follows a new Obsidian by itself, so no other
 * story notices when Obsidian draws it in another way. What becomes wrong is what the
 * plugin says about it.
 *
 * So when a step fails here, the plugin did not break: Obsidian changed. What to do then is
 * in docs/internals-docs/46-build-and-test.md, "When Obsidian changes a callout".
 */
import { browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";
import { DEFAULT_CALLOUTS } from "../../src/defaultCallouts";
import { closeWelcome } from "../support/firstLaunch";
import { inNote, openNote, readCallouts } from "../support/notes";
import { eventually, isOlderThan, isPhone, story } from "../support/story";
import { drawIn } from "../support/themes";

/** From each version on: a part of a callout with a CSS property, and what it is there. */
type Drawn = Record<string, Record<string, string>>;

/** A note callout in light mode. A later version has only what it changed. */
const DRAWN: Drawn = {
	"1.13.4": {
		".callout background-color": "oklch(0.551 0.19 257 / 0.1)",
		".callout background-image": "none",
		".callout border-color": "oklch(0.551 0.19 257 / 0.25)",
		".callout border-radius": "4px",
		".callout border-width": "0px",
		".callout box-shadow": "none",
		".callout margin": "16px 0px",
		".callout mix-blend-mode": "darken",
		".callout padding": "12px 12px 12px 24px",
		".callout-title color": "rgb(8, 109, 221)",
		".callout-title font-size": "16px",
		".callout-title gap": "4px",
		".callout-title line-height": "20.8px",
		".callout-title padding": "0px",
		".callout-icon width": "18px",
		".callout-icon svg stroke-width": "1.75px",
		".callout-title-inner color": "rgb(8, 109, 221)",
		".callout-title-inner font-weight": "600",
		".callout-content background-color": "rgba(0, 0, 0, 0)",
		".callout-content padding": "0px",
		".callout-content p font-size": "16px",
		".callout-content p margin": "16px 0px",
	},
	"1.14.0": {
		".callout-icon width": "16px",
		".callout-icon svg stroke-width": "2px",
	},
	"1.16.0": {
		".callout border-color": "oklch(0.551 0.19 257 / 0.05)",
		".callout border-radius": "8px",
		".callout border-width": "1px",
		".callout padding": "16px",
		".callout-title gap": "8px",
		".callout-content padding": "0px 0px 0px 24px",
		".callout-content p margin": "8px 0px 0px",
	},
};

/** What is another size on a phone. */
const ON_A_PHONE: Drawn = {
	"1.13.4": { ".callout-icon width": "20px" },
	"1.16.0": { ".callout-content padding": "0px 0px 0px 28px" },
};

/** What `drawn` comes to in the running Obsidian. */
const inThisVersion = (drawn: Drawn): Record<string, string> =>
	Object.assign({}, ...Object.keys(drawn).map((version) => (isOlderThan(version) ? {} : drawn[version]))) as Record<
		string,
		string
	>;

/**
 * What the callout in the note has in each of the `rows`. Two browsers count a color a little
 * differently, so it is rounded. And how thin a thin line gets depends on the screen, so
 * anything under a pixel is one.
 */
const readDrawn = (rows: string[]): Promise<Record<string, string>> =>
	browser.execute(
		(wanted) =>
			Object.fromEntries(
				wanted.map((row) => {
					const [, part, property] = /^(.*) (\S+)$/.exec(row)!;
					const look = getComputedStyle(document.querySelector(`.markdown-reading-view ${part}`)!);
					const round = (number: string): string => String(Number(Number(number).toPrecision(3)));
					const value = look.getPropertyValue(property!).replace(/\d+\.\d{3,}/g, round);
					return [row, value.replace(/\b0\.\d+px/g, "1px")];
				}),
			),
		rows,
	);

/** Every kind of callout that Obsidian's style sheet has colors or an icon for. */
const readKinds = (): Promise<string[]> =>
	browser.execute(() => {
		const css = Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules));
		const ids = css.flatMap((rule) => Array.from(rule.cssText.matchAll(/\[data-callout="([^"]+)"\]/g)));
		return Array.from(new Set(ids.map(([, id]) => id!))).sort();
	});

/** Obsidian's own kinds of callout and their other names, as the plugin has them. A note is what every unknown callout is, so it has no rule. */
const KINDS = DEFAULT_CALLOUTS.flatMap((kind) => [kind.id, ...(kind.aliases ?? [])].map((id) => ({ ...kind, id })));
/** As many callouts as one screen of a phone draws. */
const ONE_SCREEN = 9;

story("Obsidian without the plugin", () => {
	before(async () => {
		await closeWelcome();
		await obsidianPage.disablePlugin("callout-studio");
	});

	it("draws a callout as it did", async () => {
		const expected = { ...inThisVersion(DRAWN), ...((await isPhone()) ? inThisVersion(ON_A_PHONE) : {}) };
		await drawIn("light");
		await openNote("Callout.md", "Words above\n\n> [!note] Title\n> Text", "reading");
		await inNote(".callout").waitForDisplayed();
		await eventually(() => readDrawn(Object.keys(expected)), expected);
	});

	it("has the kinds of callout that the plugin says it has, in the same colors and with the same icons", async () => {
		await eventually(
			readKinds,
			KINDS.map(({ id }) => id)
				.filter((id) => id !== "note")
				.sort(),
		);
		for (const mode of ["light", "dark"] as const) {
			await drawIn(mode);
			for (let from = 0; from < KINDS.length; from += ONE_SCREEN) {
				const shown = KINDS.slice(from, from + ONE_SCREEN);
				await openNote(`${mode} ${from}.md`, shown.map(({ id }) => `> [!${id}]`).join("\n\n"), "reading");
				const read = async ({ id }: { id: string }): Promise<string> => {
					const [look] = await readCallouts(id);
					return `${id} in ${mode}: ${look?.accent}, ${look?.icon}`;
				};
				await eventually(
					() => Promise.all(shown.map(read)),
					shown.map(({ id, icon, colorLight, colorDark }) => {
						const color = mode === "light" ? colorLight : colorDark;
						return `${id} in ${mode}: ${color}, lucide-${icon.value.replace("lucide-", "")}`;
					}),
				);
			}
		}
	});
});
