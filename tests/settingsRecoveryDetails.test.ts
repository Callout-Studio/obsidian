import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Component, type App } from "obsidian";
import { DEFAULT_CALLOUTS } from "../src/defaultCallouts";
import { getLocale, registerLocale, setLocale, t } from "../src/i18n";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import type { RecoverySource } from "../src/manager/settingsRecoveryService";
import { setupDetails, type SetupDetails } from "../src/manager/setupDetails";
import { mergeVersions } from "../src/manager/setupVersions";
import { SettingsRecoveryDetailsModal } from "../src/settings/SettingsRecoveryDetailsModal";
import { recoveryFieldLabel } from "../src/settings/recoveryDetailFields";
import { renderRecoveryDetails } from "../src/settings/recoveryDetailsView";
import { formatNumber } from "../src/settings/recoveryValues";
import type { CustomPalette, PluginData } from "../src/types";
import { definition } from "./support/discoveryHarness";
import { fakeDom, type FakeElement } from "./support/fakeDom";
import { TestKeymap, TestScope } from "./support/fakeKeymap";
import { readRepoFile } from "./support/sourceScan";

function savedSetup(): PluginData {
	const registry = new CalloutRegistry();
	registry.load(null);
	return registry.toSaveData();
}

/** `current` is what runs now; `earlier` is the saved version restoring would bring back. */
function compare(current: Partial<PluginData>, earlier: Partial<PluginData> | null): SetupDetails {
	return setupDetails(
		{ kind: "history", time: 123, path: null, historyHash: null, origin: "this-device", data: earlier },
		current,
	);
}

/** Drive the fake timers the batched render yields on, until `done` says it finished. */
async function settle(done: () => boolean): Promise<void> {
	for (let turn = 0; turn < 500 && !done(); turn++) {
		fakeDom.window.flushTimers();
		await new Promise((resolve) => setImmediate(resolve));
	}
}

async function render(details: SetupDetails, locale = "en", isCurrent?: () => boolean) {
	fakeDom.light();
	const previousLocale = getLocale();
	setLocale(locale);
	const root = fakeDom.document.body.createDiv();
	const component = new Component();
	component.load();
	let finished = false;
	const rendering = renderRecoveryDetails(root as unknown as HTMLElement, details, component, isCurrent).then(() => {
		finished = true;
	});
	await settle(() => finished);
	await rendering;
	return {
		root,
		component,
		destroy: () => {
			component.unload();
			root.remove();
			setLocale(previousLocale);
		},
	};
}

const text = (element: FakeElement | null | undefined): string => element?.textContent ?? "";
const sections = (root: FakeElement): (string | null)[] =>
	root.querySelectorAll("[data-recovery-section]").map((section) => section.getAttribute("data-recovery-section"));
const item = (root: FakeElement, key: string): FakeElement => {
	const found = root.querySelector(`[data-recovery-item="${key}"]`);
	assert.ok(found, key);
	return found;
};
const labels = (group: FakeElement): string[] =>
	group.querySelectorAll(".cs-recovery-field-label").map((label) => label.textContent);

function palette(over: Partial<CustomPalette> = {}): CustomPalette {
	return {
		id: "cp-sea",
		name: "Sea",
		colorLight: "#111111",
		colorDark: "#222222",
		bgColorLight: "#333333",
		bgColorDark: "#444444",
		textColorLight: "#555555",
		textColorDark: "#666666",
		...over,
	};
}

/** A difference in every section that has one, so order and numbering can be checked together. */
function everySection(): SetupDetails {
	const current = savedSetup(),
		earlier = savedSetup();
	earlier.callouts = [definition({ id: "mine" })];
	current.callouts = [{ ...DEFAULT_CALLOUTS.find((row) => row.id === "note")!, colorLight: "#123456" }];
	earlier.settings.iconSources.materialWeightDefault = 700;
	earlier.settings.fallbackCalloutId = "tip";
	earlier.settings.customPalettes = [palette()];
	earlier.settings.globalStyle.borderRadius = 19;
	earlier.settings.contextMenu.enabled = false;
	earlier.settings.disabledFixedCommands = ["open-settings"];
	earlier.settings.language = "he";
	Object.assign(earlier.settings, { futureSetting: "from a newer version" });
	return compare(current, earlier);
}

describe("earlier setup detail reports", () => {
	it("shows the comparison outcome for identical and unreadable versions, even with no known date", async () => {
		for (const data of [savedSetup(), null]) {
			const source: RecoverySource = {
				kind: "copy",
				time: null,
				path: "data copy.json",
				historyHash: null,
				origin: null,
				data,
			};
			const version = mergeVersions([source])[0]!;
			const h = await render({ ...setupDetails(source, savedSetup()), version });
			try {
				assert.equal(h.root.querySelectorAll(".cs-version-category").length, 0);
				assert.equal(h.root.querySelector(".cs-recovery-detail-saved"), null);
				assert.equal(h.root.querySelector(".cs-version-copy-file"), null);
				assert.equal(
					text(h.root.querySelector(".cs-recovery-change-divider")),
					t(data ? "recovery.same" : "versions.details.comparisonUnavailable"),
				);
				assert.equal(h.root.querySelector(".cs-recovery-change-counts"), null);
				if (!data)
					assert.equal(
						text(h.root.querySelector(".cs-recovery-detail-prose")),
						t("recovery.details.unreadable"),
					);
				assert.equal(h.root.querySelectorAll("table").length, 0);
			} finally {
				h.destroy();
			}
		}
	});

	it("splits the report into the settings page's sections, in its order, each a four-column table", async () => {
		const h = await render(everySection());
		try {
			assert.deepEqual(sections(h.root), [
				"user",
				"builtin",
				"fallback",
				"palettes",
				"iconSources",
				"style",
				"contextMenu",
				"commands",
				"language",
				"other",
			]);
			for (const section of h.root.querySelectorAll("[data-recovery-section]")) {
				assert.equal(section.tagName.toLowerCase(), "table");
				const toggle = section.querySelector("thead .cs-recovery-section-toggle");
				assert.ok(toggle, "the title row folds the section");
				// The shared heading count, beside the title rather than inside
				// it, so a title cut short still shows how many changes it holds.
				const count = toggle.children.find((child) => child.hasClass("cs-faint-count"));
				assert.equal(text(count), ` ${section.querySelectorAll("tbody").length}`);
				assert.deepEqual(
					section.querySelectorAll(".cs-recovery-column-row th").map((th) => th.textContent),
					[
						t("recovery.details.column.number"),
						t("recovery.details.column.item"),
						t("recovery.details.current"),
						t("recovery.details.restored"),
					],
				);
			}
		} finally {
			h.destroy();
		}
	});

	it("numbers every change once, continuously across sections, over all of its rows", async () => {
		const h = await render(everySection());
		try {
			const numbers = h.root.querySelectorAll(".cs-recovery-number");
			assert.deepEqual(
				numbers.map((cell) => cell.textContent),
				numbers.map((_, index) => String(index + 1)),
			);
			for (const cell of numbers) {
				assert.equal(
					cell.getAttribute("rowspan"),
					String(cell.closest("tbody")!.querySelectorAll("tr").length),
				);
			}
			assert.equal(
				text(h.root.querySelector(".cs-recovery-count-total")),
				t("versions.details.differences", { count: numbers.length }),
			);
		} finally {
			h.destroy();
		}
	});

	it("keeps every change to one callout in one row group, one line per field, never in boxes", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		current.callouts = [
			definition({ id: "wow", icon: { type: "lucide", value: "star" }, colorLight: "#111111", foldable: false }),
		];
		earlier.callouts = [
			definition({ id: "wow", icon: { type: "emoji", value: "🚀" }, colorLight: "#222222", foldable: true }),
		];
		const h = await render(compare(current, earlier));
		try {
			assert.equal(h.root.querySelectorAll('[data-recovery-item="callout:wow"]').length, 1);
			const group = item(h.root, "callout:wow");
			assert.deepEqual(labels(group), ["icon", "colorLight", "foldable"].map(recoveryFieldLabel));
			const [now, restored] = group.querySelectorAll(".cs-recovery-field-row")[1]!.querySelectorAll("td");
			assert.ok(text(now).includes("#111111"));
			assert.ok(text(restored).includes("#222222"));
			assert.ok(
				text(group.querySelectorAll(".cs-recovery-field-row")[0]).includes("🚀"),
				"the emoji itself is drawn",
			);
			assert.equal(h.root.querySelectorAll("details").length, 0);
			assert.equal(h.root.querySelectorAll(".cs-recovery-change-field").length, 0);
		} finally {
			h.destroy();
		}
	});

	it("shows a long value as an excerpt with its length, never behind a disclosure", async () => {
		const long = `start ${"payload ".repeat(400)}END-OF-VALUE`;
		const current = savedSetup(),
			earlier = savedSetup();
		current.callouts = [definition({ id: "long" })];
		earlier.callouts = [definition({ id: "long", metadata: { note: long } })];
		const h = await render(compare(current, earlier));
		try {
			assert.equal(h.root.querySelectorAll("details").length, 0);
			assert.ok(!text(h.root).includes("END-OF-VALUE"));
			assert.ok(
				text(h.root).includes(t("recovery.details.value.longText", { count: formatNumber(long.length) })),
			);
		} finally {
			h.destroy();
		}
	});

	it("shows a global style change once, in the style section, and no callout rows for it", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		earlier.settings.globalStyle.borderRadius = 19;
		const h = await render(compare(current, earlier));
		try {
			assert.deepEqual(sections(h.root), ["style"]);
			const rows = item(h.root, "style:regular").querySelectorAll(".cs-recovery-field-row");
			assert.equal(rows.length, 1);
			assert.equal(text(rows[0]!.querySelector(".cs-recovery-field-label")), recoveryFieldLabel("borderRadius"));
			assert.deepEqual(
				rows[0]!.querySelectorAll("td").map((cell) => cell.textContent),
				[t("recovery.details.value.px", { value: "4" }), t("recovery.details.value.px", { value: "19" })],
			);
		} finally {
			h.destroy();
		}
	});

	it("matches palettes by id, so a rename is one changed row with its fields", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		current.settings.customPalettes = [palette()];
		earlier.settings.customPalettes = [
			palette({ name: "Ocean", colorLight: "#abcdef" }),
			palette({ id: "cp-new", name: "New" }),
		];
		const h = await render(compare(current, earlier));
		try {
			assert.deepEqual(labels(item(h.root, "palette:cp-sea")), ["name", "colorLight"].map(recoveryFieldLabel));
			const added = item(h.root, "palette:cp-new");
			assert.ok(added.hasClass("is-added"));
			assert.ok(text(added).includes(t("recovery.details.onlySaved")));
		} finally {
			h.destroy();
		}
	});

	it("names a built-in preset palette, under an id it had before a rename too", async () => {
		// Version history used to read only the saved palettes, so every preset
		// id showed as a missing palette; an older backup saved on "violet"
		// should read as the Purple it is now.
		const current = savedSetup(),
			earlier = savedSetup();
		current.callouts = [definition({ id: "idea", paletteId: "pink" })];
		earlier.callouts = [definition({ id: "idea", paletteId: "violet" })];
		const h = await render(compare(current, earlier));
		try {
			const group = item(h.root, "callout:idea");
			assert.deepEqual(labels(group), [recoveryFieldLabel("paletteId")]);
			const [now, restored] = group.querySelectorAll(".cs-recovery-field-row")[0]!.querySelectorAll("td");
			assert.ok(text(now).includes(t("colorName.pink")), text(now));
			// The Purple preset is labelled through `colorName.violet` — see en.ts.
			assert.ok(text(restored).includes(t("colorName.violet")), text(restored));
			assert.ok(!text(group).includes(t("recovery.details.value.paletteMissing")));
		} finally {
			h.destroy();
		}
	});

	it("names each context-menu entry that is shown or hidden, and lists a changed order", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		const regular = structuredClone(current.settings.contextMenu.items.regular).reverse();
		regular[0]!.enabled = !regular[0]!.enabled;
		earlier.settings.contextMenu.items.regular = regular;
		const h = await render(compare(current, earlier));
		try {
			const group = item(h.root, "menu:regular");
			assert.equal(labels(group).at(-1), t("recovery.details.order"));
			assert.equal(group.querySelectorAll("ol").length, 2);
			assert.ok(labels(group).length >= 2, "a visibility row and the order row");
		} finally {
			h.destroy();
		}
	});

	it("names each library shown or hidden in Pick an icon, and lists a changed library order", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		earlier.settings.iconLibraries = {
			order: ["image", "lucide", "tabler", "material", "emoji", "octicons", "fa", "rpg-awesome", "simple-icons"],
			hidden: ["emoji"],
		};
		const h = await render(compare(current, earlier));
		try {
			assert.deepEqual(sections(h.root), ["iconSources"]);
			const group = item(h.root, "iconLibraries");
			assert.deepEqual(labels(group), [t("iconPicker.emoji"), t("recovery.details.order")]);
			assert.equal(group.querySelectorAll("ol").length, 2, "the order as it is, and as it would be");
			assert.ok(text(group).includes(t("iconPicker.custom")), "libraries are named as the picker names them");
		} finally {
			h.destroy();
		}
	});

	it("reads an order written out in the catalog's own sequence as no difference", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		earlier.settings.iconLibraries = {
			order: ["lucide", "tabler", "material", "emoji", "octicons", "fa", "rpg-awesome", "simple-icons", "image"],
			hidden: [],
		};
		const h = await render(compare(current, earlier));
		try {
			assert.deepEqual(sections(h.root), []);
		} finally {
			h.destroy();
		}
	});

	it("shows custom commands by their setup and built-in commands as on or off", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		earlier.settings.customCommands = [{ id: "cc-one", calloutId: "note", role: "heading", headingLevel: 3 }];
		earlier.settings.disabledFixedCommands = ["open-settings"];
		const h = await render(compare(current, earlier));
		try {
			const command = item(h.root, "command:cc-one");
			assert.ok(command.hasClass("is-added"));
			assert.ok(text(command).includes("[!note]"));
			assert.ok(text(command).includes(t("recovery.details.value.headingLevel", { value: 3 })));
			assert.deepEqual(
				item(h.root, "fixed:open-settings")
					.querySelectorAll("td")
					.map((cell) => cell.textContent),
				[t("recovery.details.value.on"), t("recovery.details.value.off")],
			);
		} finally {
			h.destroy();
		}
	});

	it("labels settings this version does not know by their saved keys", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		Object.assign(earlier.settings, { futureSetting: { futurePreference: "future-value" } });
		const h = await render(compare(current, earlier));
		try {
			assert.deepEqual(sections(h.root), ["other"]);
			const group = item(h.root, "other:futureSetting");
			for (const literal of ["futureSetting", "futurePreference", "future-value"])
				assert.ok(text(group).includes(literal), literal);
		} finally {
			h.destroy();
		}
	});

	it("localizes the difference labels while identifiers stay literal", async () => {
		registerLocale("fr", {
			"recovery.details.field.colorLight": "Couleur traduite",
			"recovery.details.changesTitle": "Modifications traduites",
			"versions.details.difference": "{{count}} différence traduite",
		});
		const current = savedSetup(),
			earlier = savedSetup();
		current.callouts = [definition({ id: "fixed-callout-id" })];
		earlier.callouts = [definition({ id: "fixed-callout-id", colorLight: "#abcdef" })];
		const details = compare(current, earlier);
		const h = await render({ ...details, version: mergeVersions([details.source])[0]! }, "fr");
		try {
			assert.equal(text(h.root.querySelector(".cs-recovery-change-title")), "Modifications traduites");
			assert.equal(text(h.root.querySelector(".cs-recovery-count-total")), "1 différence traduite");
			assert.deepEqual(labels(item(h.root, "callout:fixed-callout-id")), ["Couleur traduite"]);
			assert.ok(text(h.root).includes("[!fixed-callout-id]"));
		} finally {
			h.destroy();
		}
	});

	it("stops drawing as soon as the window has moved on", async () => {
		const current = savedSetup(),
			earlier = savedSetup();
		earlier.callouts = Array.from({ length: 20 }, (_, index) => definition({ id: `extra-${index}` }));
		// The window is asked after each batch; answering "moved on" ends the render there.
		const h = await render(compare(current, earlier), "en", () => false);
		try {
			const drawn = h.root.querySelectorAll(".cs-recovery-item").length;
			assert.ok(drawn > 0 && drawn < 20, `drew ${drawn} of 20`);
		} finally {
			h.destroy();
		}
	});

	it("says so when there is nothing to compare or nothing differs", async () => {
		const unreadable = await render(compare(savedSetup(), null));
		const same = await render(compare(savedSetup(), savedSetup()));
		try {
			assert.ok(text(unreadable.root).includes(t("recovery.details.unreadable")));
			assert.ok(text(same.root).includes(t("recovery.same")));
			assert.equal(same.root.querySelectorAll("table").length, 0);
		} finally {
			unreadable.destroy();
			same.destroy();
		}
	});
});

describe("viewing details from Version history", () => {
	it("shows the unknown-time notice in the window title when the source has no date", async () => {
		const previous = getLocale();
		setLocale("en");
		const app = { keymap: new TestKeymap(), scope: new TestScope() } as unknown as App;
		const data = savedSetup();
		const source: RecoverySource = {
			kind: "copy",
			time: null,
			path: "data copy.json",
			historyHash: null,
			origin: null,
			data,
		};
		const modal = new SettingsRecoveryDetailsModal(app, setupDetails(source, data));
		const containerEl = fakeDom.document.body.createDiv({ cls: "modal-container" });
		const modalEl = containerEl.createDiv({ cls: "modal" });
		const titleEl = modalEl.createDiv({ cls: "modal-header" }).createDiv({ cls: "modal-title" });
		const contentEl = modalEl.createDiv({ cls: "modal-content" });
		Object.assign(modal, {
			containerEl,
			modalEl,
			titleEl,
			contentEl,
			app,
			scope: app.scope,
			setTitle: (title: string) => {
				titleEl.setText(title);
				return modal;
			},
		});
		try {
			modal.onOpen();
			await settle(() => contentEl.getAttribute("aria-busy") === "false");
			assert.equal(
				text(titleEl.querySelector(".cs-version-detail-date")),
				` (${t("recovery.details.unknownTime")})`,
			);
			assert.equal(contentEl.querySelector(".cs-recovery-detail-source"), null);
		} finally {
			modal.onClose();
			containerEl.remove();
			setLocale(previous);
		}
	});
});

/**
 * The window's look (finding S9-12): the summary has no frame, and every line
 * in the tables is Obsidian's table line, solid, so a theme that restyles
 * tables restyles these too.
 */
describe("Version details look like Obsidian's tables", () => {
	const css = readRepoFile("styles.css").replace(/\/\*[\s\S]*?\*\//g, "");
	const rules: string[] = css.match(/[^{}]+\{[^{}]*\}/g) ?? [];
	/** Every rule whose selector names `cls`, with its declarations. */
	const rulesNaming = (cls: string) => rules.filter((rule) => rule.split("{")[0]!.includes(cls));

	it("draws no frame around the summary", () => {
		for (const rule of rulesNaming(".cs-recovery-detail-outcome")) {
			assert.doesNotMatch(rule, /border|background|padding/, rule);
		}
	});

	it("separates with Obsidian's solid table line, never a dashed one", () => {
		const lines = [
			...rulesNaming(".cs-recovery-comparison"),
			...rulesNaming(".cs-recovery-item"),
			...rulesNaming(".cs-recovery-field-row"),
		].filter((rule) => /border(-[a-z-]+)?:/.test(rule));
		assert.ok(lines.length >= 4, "found the table's lines");
		for (const rule of lines) {
			assert.doesNotMatch(rule, /dashed/, rule);
			assert.doesNotMatch(rule, /border(-[a-z-]+)?:\s*\d+px solid var\(--background-modifier-border\)/, rule);
		}
		assert.ok(
			rulesNaming(".cs-recovery-column-row > th").some(
				(rule) => /--table-header-weight/.test(rule) && /--table-header-color/.test(rule),
			),
		);
	});
});
