/**
 * tests/quickInsert.test.ts — the ribbon's quick-insert window.
 *
 * Three separable things, and the split is deliberate:
 *
 * - **What the list shows.** Pure functions over definitions, so they are
 *   tested as functions: matching, the source partition, and the one sort that
 *   keeps built-ins and the user's own callouts *mixed* rather than grouped.
 * - **What the button writes.** The window calls `wrapSelectionInCallout` and
 *   nothing else, which is the point — the `Wrap in callout` command and every
 *   user-built wrap command call the same function, so a third answer to "what
 *   does a paragraph become" cannot exist. The cases below are the ones the
 *   window is *for* and that `calloutBlockTools.test.ts` does not already pin:
 *   a cursor sitting inside a paragraph, a blank line, a list, a blockquote,
 *   several paragraphs at once — plus the single-edit guarantee that makes one
 *   Undo put everything back.
 * - **Which editor it writes into.** The one piece with no precedent in this
 *   plugin: every other write arrives through an `editorCallback`, so Obsidian
 *   decides. A window opened from the ribbon has to decide for itself, and get
 *   it right some seconds later.
 * - **What it says when it can't.** "Nowhere to insert" is three situations —
 *   no note, a note being *read*, and a note being edited whose editor cannot
 *   name a cursor — and each has a different way out. The resolver names which
 *   one it is; the window turns that name into one of three sentences. Both
 *   halves are pinned below, because a single message for all three is exactly
 *   what this replaced.
 *
 * The window itself is not constructed here. `Modal` in the stub is a bare
 * marker class and `Plugin` has no `addRibbonIcon`, so a test that built one
 * would be testing the stub.
 */
import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { MarkdownRenderer } from "obsidian";
import { en } from "../src/i18n/en";
import { quickInsertEmptyMessage } from "../src/settings/quickInsertMessages";
import { previewMarkdown, QuickInsertPreviews } from "../src/settings/quickInsertPreview";
import { buildQuickInsertToolbar, syncQuickInsertThemeOption } from "../src/settings/quickInsertToolbar";
import { dropdownOptions, dropdownValue, pickDropdown } from "./support/selectDropdown";
import { QuickInsertModal } from "../src/settings/QuickInsertModal";
import { asEl, el, fakeDom } from "./support/fakeDom";
import { readRepoFile } from "./support/sourceScan";
import type { CalloutDefinition } from "../src/types";
import {
	calloutMatchesQuery,
	CALLOUT_SOURCE_FILTERS,
	filterCalloutList,
	isCalloutSourceFilter,
	matchedCalloutId,
	matchesSourceFilter,
	type CalloutSourceFilter,
} from "../src/utils/calloutSearch";

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

const def = (over: Partial<CalloutDefinition> = {}): CalloutDefinition => ({
	id: "warning",
	displayName: "Warning",
	icon: { type: "lucide", value: "alert-triangle" },
	colorLight: "#ff0000",
	colorDark: "#ff0000",
	foldable: false,
	defaultFolded: false,
	builtIn: true,
	source: "builtin",
	...over,
});

/**
 * The fields a window built by `Object.create(QuickInsertModal.prototype)` would
 * otherwise miss, because its class-body initialisers never ran. The list is
 * not being scrolled, so the end marker's watcher is a no-op.
 */
const pagingFields = {
	limit: 30,
	visible: [],
	sentinel: null,
	loadOnScroll: { watch() {}, stop() {} },
};

const names = (defs: readonly CalloutDefinition[]): string[] => defs.map((d) => d.displayName);

/* -------------------------------------------------------------------------- */
/* What the list shows                                                        */
/* -------------------------------------------------------------------------- */

describe("calloutMatchesQuery", () => {
	it("matches the display name, the id and any alias", () => {
		const d = def({
			id: "warn",
			displayName: "Heads up",
			aliases: ["caution", "careful"],
		});

		assert.ok(calloutMatchesQuery(d, "heads"));
		assert.ok(calloutMatchesQuery(d, "arn"), "substring, not prefix");
		assert.ok(calloutMatchesQuery(d, "caution"));
		assert.ok(calloutMatchesQuery(d, "careful"));
		assert.ok(!calloutMatchesQuery(d, "danger"));
	});

	it("is case-insensitive on both sides", () => {
		const d = def({ id: "ToDo", displayName: "To Do", aliases: ["TASK"] });

		assert.ok(calloutMatchesQuery(d, "todo"));
		assert.ok(calloutMatchesQuery(d, "to do"));
		assert.ok(calloutMatchesQuery(d, "task"));
	});

	it("matches everything when the query is empty", () => {
		assert.ok(calloutMatchesQuery(def(), ""));
	});

	it("treats punctuation and digits as ordinary characters", () => {
		// No regex anywhere in the path, so an id full of `-`, `_` and digits
		// needs no escaping and a query full of them cannot blow up.
		const d = def({ id: "step_2-of.3", displayName: "Step 2" });

		assert.ok(calloutMatchesQuery(d, "_2-of."));
		assert.ok(calloutMatchesQuery(d, "step_2"));
		assert.ok(!calloutMatchesQuery(d, "step-2"));
	});
});

describe("isCalloutSourceFilter", () => {
	it("accepts exactly the four it declares, in UI order", () => {
		assert.deepStrictEqual(CALLOUT_SOURCE_FILTERS, ["all", "builtin", "theme", "user"]);
		for (const value of CALLOUT_SOURCE_FILTERS) {
			assert.ok(isCalloutSourceFilter(value), value);
		}
		assert.strictEqual(CALLOUT_SOURCE_FILTERS.length, 4);
	});

	it("rejects anything else, including near misses and non-strings", () => {
		// This value is persisted, so it can come back from a future build, a
		// hand-edit, or another vault's export.
		for (const junk of ["", "All", "builtIn", "mine", 0, null, undefined, {}]) {
			assert.ok(!isCalloutSourceFilter(junk), JSON.stringify(junk));
		}
	});
});

describe("matchesSourceFilter", () => {
	it("gives live theme ownership precedence over stored identity", () => {
		const rows = [
			def({ id: "plain-built-in", builtIn: true }),
			def({ id: "themed-built-in", builtIn: true }),
			def({ id: "plain-user", builtIn: false, source: "user" }),
			def({ id: "themed-user", builtIn: false, source: "user" }),
			def({ id: "minted-theme", builtIn: false, source: "theme" }),
		];
		const themed = new Set(["themed-built-in", "themed-user", "minted-theme"]);
		const themeOwns = (candidate: CalloutDefinition): boolean => themed.has(candidate.id);

		const expected: Record<string, string> = {
			"plain-built-in": "builtin",
			"themed-built-in": "theme",
			"plain-user": "user",
			"themed-user": "theme",
			"minted-theme": "theme",
		};
		for (const row of rows) {
			const buckets = (["builtin", "theme", "user"] as const).filter((filter) =>
				matchesSourceFilter(row, filter, themeOwns),
			);
			assert.deepStrictEqual(buckets, [expected[row.id]], row.id);
		}
	});

	it("keeps everything under `all`", () => {
		const throws = (): boolean => {
			throw new Error("all must not need ownership");
		};
		assert.ok(matchesSourceFilter(def({ builtIn: true }), "all", throws));
		assert.ok(matchesSourceFilter(def({ builtIn: false }), "all", throws));
	});

	it("recognizes a minted theme row without a registry callback", () => {
		const themed = def({ builtIn: false, source: "theme" });
		assert.ok(matchesSourceFilter(themed, "theme"));
		assert.ok(!matchesSourceFilter(themed, "user"));
	});
});

describe("filterCalloutList", () => {
	const list = [
		def({ id: "warning", displayName: "Warning", builtIn: true }),
		def({ id: "abstract", displayName: "Abstract", builtIn: true }),
		def({ id: "recipe", displayName: "Recipe", builtIn: false, source: "user" }),
		def({ id: "note", displayName: "Note", builtIn: true }),
		def({ id: "budget", displayName: "budget", builtIn: false, source: "user" }),
	];

	it("mixes built-ins and the user's own alphabetically, never grouped", () => {
		// The whole point of one list: a user looking for "Recipe" should not
		// have to know whether they made it.
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "", filter: "all" })), [
			"Abstract",
			"budget",
			"Note",
			"Recipe",
			"Warning",
		]);
	});

	it("sorts case-insensitively, so lowercase does not sink to the bottom", () => {
		const sorted = names(filterCalloutList(list, { query: "", filter: "all" }));
		assert.ok(sorted.indexOf("budget") < sorted.indexOf("Note"));
	});

	it("narrows to one source without re-ordering what is left", () => {
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "", filter: "user" })), ["budget", "Recipe"]);
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "", filter: "builtin" })), [
			"Abstract",
			"Note",
			"Warning",
		]);
		assert.deepStrictEqual(filterCalloutList(list, { query: "", filter: "theme" }), []);
	});

	it("puts theme-restyled built-ins and saved rows only in the theme bucket", () => {
		const styled = [
			def({ id: "warning", displayName: "Warning", builtIn: true }),
			def({ id: "note", displayName: "Note", builtIn: true }),
			def({ id: "recipe", displayName: "Recipe", builtIn: false, source: "user" }),
			def({ id: "budget", displayName: "Budget", builtIn: false, source: "fallback" }),
			def({ id: "cards", displayName: "Cards", builtIn: false, source: "theme" }),
		];
		const owned = new Set(["warning", "recipe", "cards"]);
		const themeOwns = (candidate: CalloutDefinition): boolean => owned.has(candidate.id);
		const filtered = (filter: CalloutSourceFilter): string[] =>
			names(filterCalloutList(styled, { query: "", filter, themeOwns }));

		assert.deepStrictEqual(filtered("theme"), ["Cards", "Recipe", "Warning"]);
		assert.deepStrictEqual(filtered("builtin"), ["Note"]);
		assert.deepStrictEqual(filtered("user"), ["Budget"]);
		assert.deepStrictEqual(filtered("all"), ["Budget", "Cards", "Note", "Recipe", "Warning"]);
	});

	it("applies the filter and the query together", () => {
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "e", filter: "user" })), ["budget", "Recipe"]);
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "e", filter: "builtin" })), ["Note"]);
	});

	it("ranks a prefix above a match buried mid-word", () => {
		// Alphabetical order alone answered "no" with Annotation before Note,
		// because A sorts before N — which is never what the typist meant.
		const ranked = [def({ id: "annotation", displayName: "Annotation" }), def({ id: "note", displayName: "Note" })];
		assert.deepStrictEqual(names(filterCalloutList(ranked, { query: "no", filter: "all" })), [
			"Note",
			"Annotation",
		]);
	});

	it("ranks the name's own prefix above an alias's", () => {
		const ranked = [
			def({ id: "abstract", displayName: "Abstract", aliases: ["summary"] }),
			def({ id: "success", displayName: "Success" }),
		];
		assert.deepStrictEqual(names(filterCalloutList(ranked, { query: "su", filter: "all" })), [
			"Success",
			"Abstract",
		]);
	});

	it("puts an exact alias first, ahead of a longer name that starts the same", () => {
		const ranked = [
			def({ id: "tipsy", displayName: "Tipsy" }),
			def({ id: "hint", displayName: "Hint", aliases: ["tip"] }),
		];
		assert.deepStrictEqual(names(filterCalloutList(ranked, { query: "tip", filter: "all" })), ["Hint", "Tipsy"]);
	});

	it("keeps one tier alphabetical, so the order stays predictable", () => {
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "e", filter: "user" })), ["budget", "Recipe"]);
	});

	it("trims the query, so a stray space is not a failed search", () => {
		assert.deepStrictEqual(names(filterCalloutList(list, { query: "  NOTE  ", filter: "all" })), ["Note"]);
	});

	it("treats a whitespace-only query as no query at all", () => {
		assert.strictEqual(filterCalloutList(list, { query: "   ", filter: "all" }).length, list.length);
	});

	it("returns an empty list rather than everything when nothing matches", () => {
		assert.deepStrictEqual(filterCalloutList(list, { query: "zzz", filter: "all" }), []);
	});

	it("orders numbered ids the way a person reads them", () => {
		const steps = [def({ id: "step-10", displayName: "Step 10" }), def({ id: "step-2", displayName: "Step 2" })];

		assert.deepStrictEqual(names(filterCalloutList(steps, { query: "step", filter: "all" })), [
			"Step 2",
			"Step 10",
		]);
	});

	it("does not mutate the list it was given", () => {
		const original = [...list];
		filterCalloutList(list, { query: "", filter: "all" });
		assert.deepStrictEqual(list, original);
	});
});

describe("matchedCalloutId", () => {
	const abstract = def({
		id: "abstract",
		displayName: "Abstract",
		aliases: ["summary", "tldr"],
	});

	it("is the alias that was typed in full", () => {
		assert.strictEqual(matchedCalloutId(abstract, "tldr"), "tldr");
		assert.strictEqual(matchedCalloutId(abstract, "summary"), "summary");
	});

	it("is the alias a typed prefix starts, when the primary id does not", () => {
		assert.strictEqual(matchedCalloutId(abstract, "tl"), "tldr");
		assert.strictEqual(matchedCalloutId(abstract, "sum"), "summary");
	});

	it("keeps the primary id when it answers the query too", () => {
		assert.strictEqual(matchedCalloutId(abstract, "abs"), "abstract");
		assert.strictEqual(matchedCalloutId(abstract, "abstract"), "abstract");
	});

	it("is the spelling the definition has, not the one typed", () => {
		const todo = def({ id: "ToDo", displayName: "To Do", aliases: ["TASK"] });
		assert.strictEqual(matchedCalloutId(todo, "todo"), "ToDo");
		assert.strictEqual(matchedCalloutId(todo, "task"), "TASK");
	});

	it("falls back to the primary id when only the name matched, or nothing was typed", () => {
		assert.strictEqual(matchedCalloutId(abstract, ""), "abstract");
		const heads = def({ id: "warn", displayName: "Heads up", aliases: ["caution"] });
		assert.strictEqual(matchedCalloutId(heads, "heads"), "warn");
		assert.strictEqual(matchedCalloutId(def({ id: "note" }), "x"), "note");
	});

	it("answers every row calloutMatchesQuery finds with an id the row owns", () => {
		for (const query of ["a", "tl", "tldr", "mar", "heads"]) {
			for (const d of [abstract, def({ id: "warn", displayName: "Heads up", aliases: ["caution"] })]) {
				if (!calloutMatchesQuery(d, query)) continue;
				const chosen = matchedCalloutId(d, query);
				assert.ok([d.id, ...(d.aliases ?? [])].includes(chosen), `${query} → ${chosen}`);
			}
		}
	});
});

describe("quick-insert source controls and empty states", () => {
	beforeEach(() => fakeDom.light());
	it("keeps the optional live theme source in the right position", () => {
		const host = asEl(el());
		const chosen: string[] = [];
		const toolbar = buildQuickInsertToolbar(host, {
			filter: "all",
			themeLabel: "Nord",
			onQuery: () => {},
			onFilter: (filter) => chosen.push(filter),
			onKey: () => {},
		});
		const select = toolbar.filter;
		for (const [field, name] of [
			[toolbar.search, en["quickInsert.searchPlaceholder"]],
			[select.controlEl, en["quickInsert.sourceAria"]],
		] as const) {
			assert.strictEqual(field.getAttribute("aria-label"), null);
			assert.strictEqual(field.getAttribute("title"), null);
			// The first id names the field; a plain choice adds its value's id after it.
			const labelId = field.getAttribute("aria-labelledby")?.split(" ")[0];
			assert.ok(labelId);
			assert.strictEqual(host.querySelector(`#${labelId}`)?.textContent, name);
		}
		assert.strictEqual(host.querySelector("select"), null);
		assert.strictEqual(select.getValue(), "all");
		assert.deepStrictEqual(
			dropdownOptions(select.el).map((item) => item.title),
			["All", "Built-in", "Nord", "My callouts"],
		);
		assert.ok(
			select.controlEl.hasClass("clickable-icon"),
			"Obsidian's flat icon button, like Find callouts' funnel",
		);
		assert.ok(select.controlEl.querySelector(".svg-icon, .cs-select-icon"), "an icon, not a field");
		assert.strictEqual(select.controlEl.hasClass("is-active"), false, "All: nothing narrowed, so not lit");
		pickDropdown(select.el, "Nord");
		assert.deepStrictEqual(chosen, ["theme"]);
		assert.strictEqual(select.controlEl.hasClass("is-active"), true, "lit while a source narrows the list");
		assert.strictEqual(syncQuickInsertThemeOption(select, "Minimal", true, "theme"), "theme");
		assert.strictEqual(dropdownValue(select.el), "Minimal");
		assert.strictEqual(syncQuickInsertThemeOption(select, "Minimal", false, "theme"), "all");
		assert.deepStrictEqual(
			dropdownOptions(select.el).map((item) => item.title),
			["All", "Built-in", "My callouts"],
		);
		assert.strictEqual(select.getValue(), "all");
		syncQuickInsertThemeOption(select, "Solarized", true, "theme");
		assert.deepStrictEqual(
			dropdownOptions(select.el).map((item) => item.title),
			["All", "Built-in", "Solarized", "My callouts"],
		);
		assert.strictEqual(select.getValue(), "theme");
		assert.deepStrictEqual(chosen, ["theme"], "live choices never persist a synthetic change");
		toolbar.destroy();
	});

	it("omits the theme source when no usable callout is theme-owned", () => {
		const contentEl = asEl(el());
		const toolbar = buildQuickInsertToolbar(contentEl, {
			filter: "theme",
			themeLabel: "Lumines",
			onQuery: () => {},
			onFilter: () => {},
			onKey: () => {},
		});
		const listEl = contentEl.createDiv();
		let themeOwns = false;
		const modal = Object.assign(Object.create(QuickInsertModal.prototype), {
			contentEl,
			toolbar,
			listEl,
			rows: [],
			activeIndex: -1,
			pointerActive: false,
			query: "",
			filter: "theme",
			captured: { ok: true },
			previews: null,
			...pagingFields,
			plugin: {
				app: { customCss: { theme: "Lumines" } },
				registry: {
					themeOwns: () => themeOwns,
					getUserDefined: () => [],
				},
			},
		}) as {
			filter: CalloutSourceFilter;
			renderList(items: CalloutDefinition[]): void;
		};
		const styledBuiltIn = def({ id: "note", builtIn: true, source: "builtin" });
		const select = toolbar.filter;
		modal.renderList([styledBuiltIn]);
		assert.deepStrictEqual(
			dropdownOptions(select.el).map((item) => item.title),
			["All", "Built-in", "My callouts"],
		);
		assert.strictEqual(select.getValue(), "all");
		assert.strictEqual(modal.filter, "theme", "remembered preference was erased");
		assert.strictEqual(listEl.querySelectorAll(".cs-qi-row").length, 1);
		themeOwns = true;
		modal.renderList([styledBuiltIn]);
		assert.deepStrictEqual(
			dropdownOptions(select.el).map((item) => item.title),
			["All", "Built-in", "Lumines", "My callouts"],
		);
		assert.strictEqual(select.getValue(), "theme");
		assert.strictEqual(listEl.querySelectorAll(".cs-qi-row").length, 1);
		toolbar.destroy();
	});

	it("explains an empty category, but keeps failed searches generic", () => {
		assert.strictEqual(quickInsertEmptyMessage("builtin", ""), en["quickInsert.noBuiltInCallouts"]);
		assert.strictEqual(quickInsertEmptyMessage("theme", "   "), en["quickInsert.noThemeCallouts"]);
		assert.strictEqual(quickInsertEmptyMessage("user", ""), en["quickInsert.noUserCallouts"]);
		assert.strictEqual(quickInsertEmptyMessage("user", "", true), en["quickInsert.noAvailableUserCallouts"]);
		for (const filter of CALLOUT_SOURCE_FILTERS) {
			assert.strictEqual(quickInsertEmptyMessage(filter, "missing"), en["quickInsert.noResults"], filter);
		}
		assert.match(quickInsertEmptyMessage("user", ""), /Create new callout type/);
	});

	it("starts on All once, then restores the last source from this device, never from a settings write", () => {
		const memory = (source?: string) => ({
			quickInsertSource: source,
			setQuickInsertSource(next: string) {
				this.quickInsertSource = next;
			},
		});
		const firstPlugin = {
			app: {
				workspace: {
					getActiveViewOfType: () => null,
					getMostRecentLeaf: () => null,
				},
			},
			settings: { quickInsertSource: "all" },
			localState: memory(),
		} as unknown as ConstructorParameters<typeof QuickInsertModal>[0];
		const first = new QuickInsertModal(firstPlugin) as unknown as {
			filter: CalloutSourceFilter;
		};
		assert.strictEqual(first.filter, "all");

		// A synced value left by an older build seeds a device with no memory.
		const seeded = new QuickInsertModal({
			...firstPlugin,
			settings: { quickInsertSource: "theme" },
		} as typeof firstPlugin) as unknown as {
			filter: CalloutSourceFilter;
		};
		assert.strictEqual(seeded.filter, "theme");

		let saves = 0;
		const settings = { quickInsertSource: "all" };
		const localState = memory("user");
		const plugin = {
			app: {
				workspace: {
					getActiveViewOfType: () => null,
					getMostRecentLeaf: () => null,
				},
			},
			settings,
			localState,
			registry: {
				getBuiltIn: () => [],
				getUserDefined: () => [],
				getThemeProvided: () => [],
				getReal: () => undefined,
			},
			saveSettings: async () => {
				saves += 1;
			},
		} as unknown as ConstructorParameters<typeof QuickInsertModal>[0];
		const instance = new QuickInsertModal(plugin) as unknown as {
			filter: CalloutSourceFilter;
			buildToolbar(parent: HTMLElement): void;
		};
		assert.strictEqual(instance.filter, "user");

		const host = asEl(el());
		Object.assign(instance, { contentEl: asEl(el()) });
		instance.buildToolbar(host);
		const select = host.querySelector<HTMLElement>(".cs-select-dropdown")!;
		assert.ok(select);
		pickDropdown(select, en["quickInsert.sourceTheme"]!);
		assert.strictEqual(localState.quickInsertSource, "theme");
		assert.strictEqual(settings.quickInsertSource, "all", "the synced settings were changed");
		assert.strictEqual(saves, 0, "choosing a filter wrote the settings file");

		const modal = readRepoFile("src/settings/QuickInsertModal.ts");
		const code = modal.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
		assert.match(code, /private filter:\s*CalloutSourceFilter\s*=\s*"all"/);
		assert.match(code, /registry\.themeOwns\(def\)/);
		assert.match(code, /usable\.some\(\(def\)\s*=>\s*this\.plugin\.registry\.themeOwns\(def\)\)/);
		assert.match(code, /workspace\.on\("css-change",\s*this\.onRegistryChange\)/);
		assert.match(code, /workspace\.offref\(this\.cssChangeRef\)/);
		assert.match(code, /this\.previews\.invalidate\(\);\s*this\.renderList\(\)/);
	});
});

/* -------------------------------------------------------------------------- */
/* What the Insert button writes                                              */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* What it says when it can't                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The window turns a problem into a sentence through two `Record`s of the
 * union, so *coverage* is the compiler's job — a fourth problem without a
 * message is a build error. What the compiler cannot see is either half of what
 * matters here: `t()` takes a bare `string`, so a key that no longer exists in
 * `en.ts` typechecks and then shows the user the key itself; and nothing at all
 * stops three problems from being handed the same sentence, which is the state
 * this replaced.
 */

/* -------------------------------------------------------------------------- */
/* The row is a real callout                                                  */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* A row is the spelling the search found                                     */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* A long list is drawn a page at a time                                      */
/* -------------------------------------------------------------------------- */

const manyCallouts = (count: number): CalloutDefinition[] =>
	Array.from({ length: count }, (_, i) => {
		const n = String(i + 1).padStart(3, "0");
		return def({ id: `c${n}`, displayName: `Callout ${n}`, builtIn: false, source: "user" });
	});

describe("previews are rendered for the rows asked for, once each", () => {
	/** Renders each markdown block as an empty callout, and records every batch. */
	function withRenderer(body: (batches: string[][]) => Promise<void>): Promise<void> {
		const batches: string[][] = [];
		const stub = MarkdownRenderer as unknown as { render: unknown };
		const original = stub.render;
		stub.render = (_app: unknown, markdown: string, target: HTMLElement): Promise<void> => {
			const blocks = markdown.split("\n\n");
			batches.push(blocks);
			blocks.forEach(() => target.createDiv({ cls: "callout" }));
			return Promise.resolve();
		};
		return body(batches).finally(() => {
			stub.render = original;
		});
	}
	const [a, b, c] = manyCallouts(3) as [CalloutDefinition, CalloutDefinition, CalloutDefinition];
	const app = {} as never;

	it("renders only what is asked for, keeps it, and says when it lands", async () => {
		await withRenderer(async (batches) => {
			let landed = 0;
			const previews = new QuickInsertPreviews(app, () => {
				landed++;
			});
			await previews.ensure([a, b]);
			assert.deepStrictEqual(batches, [[previewMarkdown(a), previewMarkdown(b)]]);
			assert.ok(previews.get(a.id)?.hasClass("cs-qi-preview"));
			assert.strictEqual(previews.get(c.id), null, "never asked for");
			assert.strictEqual(landed, 1);
			await previews.ensure([a, b, c]);
			assert.deepStrictEqual(batches[1], [previewMarkdown(c)], "a and b are not rendered again");
			await previews.ensure([a, b, c]);
			assert.strictEqual(batches.length, 2, "everything fresh: nothing to render");
			previews.destroy();
		});
	});

	it("renders only the rows asked for again after a change, and shows the old one until then", async () => {
		await withRenderer(async (batches) => {
			const previews = new QuickInsertPreviews(app);
			await previews.ensure([a, b, c]);
			const old = previews.get(a.id);
			previews.invalidate();
			assert.strictEqual(previews.get(a.id), old, "stale artwork rather than a blank row");
			await previews.ensure([a]);
			assert.deepStrictEqual(batches[1], [previewMarkdown(a)], "b and c were not on screen");
			assert.notStrictEqual(previews.get(a.id), old);
			previews.destroy();
		});
	});

	it("renders a renamed callout again even though nothing was invalidated", async () => {
		await withRenderer(async (batches) => {
			const previews = new QuickInsertPreviews(app);
			await previews.ensure([a]);
			await previews.ensure([{ ...a, displayName: "Renamed" }]);
			assert.strictEqual(batches.length, 2);
			assert.match(batches[1]![0]!, /Renamed/);
			previews.destroy();
		});
	});

	it("renders and files a callout per spelling, so an alias search never shows the primary's title", async () => {
		await withRenderer(async (batches) => {
			const abstract = def({ id: "abstract", displayName: "Abstract", aliases: ["tldr"] });
			const previews = new QuickInsertPreviews(app);
			await previews.ensure([abstract]);
			await previews.ensure([abstract], () => "tldr");
			assert.deepStrictEqual(batches, [["> [!abstract] Abstract"], ["> [!tldr] Tldr"]]);
			const primary = previews.get("abstract");
			const alias = previews.get("abstract", "tldr");
			assert.ok(primary && alias && primary !== alias);
			assert.strictEqual(previews.get("abstract", "abstract"), primary, "the primary id is the unspelled one");
			assert.strictEqual(previews.get("abstract", "summary"), null, "another spelling is its own preview");
			await previews.ensure([abstract], () => "tldr");
			assert.strictEqual(batches.length, 2, "both are fresh: nothing to render");
			previews.destroy();
		});
	});

	it("files a render under the spelling it was asked for, even if the search moves on meanwhile", async () => {
		await withRenderer(async () => {
			const abstract = def({ id: "abstract", displayName: "Abstract", aliases: ["tldr"] });
			const previews = new QuickInsertPreviews(app);
			let spelling = "tldr";
			const pending = previews.ensure([abstract], () => spelling);
			spelling = "abstract";
			await pending;
			assert.ok(previews.get("abstract", "tldr"));
			assert.strictEqual(previews.get("abstract"), null);
			previews.destroy();
		});
	});

	it("does not render a callout twice for two overlapping asks", async () => {
		await withRenderer(async (batches) => {
			const previews = new QuickInsertPreviews(app);
			await Promise.all([previews.ensure([a, b]), previews.ensure([b, c])]);
			assert.deepStrictEqual(batches, [[previewMarkdown(a), previewMarkdown(b)], [previewMarkdown(c)]]);
			previews.destroy();
		});
	});

	it("keeps nothing from a render that finishes after the window closed", async () => {
		await withRenderer(async () => {
			let landed = 0;
			const previews = new QuickInsertPreviews(app, () => {
				landed++;
			});
			const pending = previews.ensure([a]);
			previews.destroy();
			await pending;
			assert.strictEqual(previews.get(a.id), null);
			assert.strictEqual(landed, 0);
		});
	});
});
