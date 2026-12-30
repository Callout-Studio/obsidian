/**
 * "Update your notes?" — what the callout editor's Save asks before a note
 * changes (GitHub: Nathan, after #86). One question for everything: the
 * changes, then Leave them as they are (chosen on opening — no note changes
 * unless the user says so) or Change them to one of this callout's own ids.
 * Cancel saves nothing.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import type { App } from "obsidian";
import { t } from "../src/i18n";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { askNoteChanges } from "../src/settings/editor/askNoteChanges";
import { NoteChangesModal, type NoteChangesModalInput } from "../src/settings/editor/NoteChangesModal";
import {
	pendingNoteChanges,
	type NoteChangeFormState,
	type NoteChoices,
	type PendingNoteChanges,
} from "../src/settings/editor/noteChanges";
import { foldTally, noteChangeQuestion } from "../src/settings/editor/noteChangeQuestion";
import type { CalloutDefinition } from "../src/types";
import type { IdNoteStats, NoteTally } from "../src/utils/idNoteStats";
import { fakeDom, NODE_TEXT, type FakeElement } from "./support/fakeDom";
import { TestKeymap, TestScope } from "./support/fakeKeymap";

function def(over: Partial<CalloutDefinition> & { id: string }): CalloutDefinition {
	return {
		displayName: over.id,
		icon: { type: "lucide", value: "star" },
		colorLight: "#448aff",
		colorDark: "#448aff",
		foldable: false,
		defaultFolded: false,
		builtIn: false,
		source: "user",
		...over,
	};
}

function form(over: Partial<NoteChangeFormState> = {}): NoteChangeFormState {
	return {
		calloutId: "abstract2",
		aliases: [],
		displayName: "Abstract2",
		foldable: false,
		defaultFolded: false,
		...over,
	};
}

const pendingOf = (existing: CalloutDefinition, state: NoteChangeFormState): PendingNoteChanges =>
	pendingNoteChanges({ existing, state, vaultIdFormsFor: (d, forms) => forms ?? [d.id, ...(d.aliases ?? [])] });

function tally(count: number, ...files: string[]): NoteTally {
	return { count, files: new Set(files) };
}

function stats(entries: Record<string, Partial<IdNoteStats>>): Map<string, IdNoteStats> {
	return new Map(
		Object.entries(entries).map(([key, one]) => [
			key,
			{
				uses: one.uses ?? tally(0),
				foldDiffers: one.foldDiffers ?? tally(0),
				titled: one.titled ?? tally(0),
			},
		]),
	);
}

describe("what the question asks", () => {
	const callout = def({ id: "abstract2", displayName: "Abstract2", aliases: ["test"] });

	it("asks nothing when no note uses what would change", () => {
		const pending = pendingOf(callout, form());
		assert.equal(noteChangeQuestion(pending, stats({ test: {} })), null);
	});

	it("lists fold marks only when one would change", () => {
		const folding = def({ id: "f", aliases: ["g"] });
		const pending = pendingOf(
			folding,
			form({ calloutId: "f", displayName: "f", foldable: true, defaultFolded: true }),
		);
		const counts = stats({
			f: { foldDiffers: tally(1, "a.md") },
			g: { uses: tally(2, "b.md"), foldDiffers: tally(2, "b.md") },
		});
		assert.equal(foldTally(pending, counts, [])?.count, 1);
		assert.equal(foldTally(pending, counts, ["g"])?.count, 3);
		assert.equal(noteChangeQuestion(pending, counts)?.fold, "-");
		const settled = stats({ f: {}, g: {} });
		assert.equal(noteChangeQuestion(pending, settled), null);
	});

	it("lists everything that might apply when the notes could not all be read", () => {
		const both = def({ id: "idea", displayName: "Idea", aliases: ["test"] });
		const pending = pendingOf(both, form({ calloutId: "insight", displayName: "Insight", foldable: true }));
		const question = noteChangeQuestion(pending, null);
		assert.ok(question);
		assert.deepEqual(
			question.ids.map(({ leaving, uses }) => [leaving.id, uses]),
			[
				["idea", null],
				["test", null],
			],
		);
		assert.equal(question.fold, "+");
		assert.equal(question.affected, null);
	});
});

/** A line as it reads, a `\n` for each of its line breaks. */
function lineText(line: FakeElement): string {
	return line.childNodes.map((node) => (node.nodeType === NODE_TEXT ? node.nodeValue : "\n")).join("");
}

/** Open the window on the fake DOM and drive it. */
function open(input: NoteChangesModalInput) {
	fakeDom.light();
	const app = { keymap: new TestKeymap(), scope: new TestScope() } as unknown as App;
	const modal = new NoteChangesModal(app, input);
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
		open: () => modal.onOpen(),
		close: () => modal.onClose(),
	});
	let answer: NoteChoices | null | undefined;
	void modal.ask().then((result) => {
		answer = result;
	});
	const button = (label: string): FakeElement =>
		modalEl.querySelectorAll(".modal-button-container button").find((el) => el.textContent === label)!;
	const cards = () => contentEl.querySelectorAll(".cs-option-box");
	return {
		titleEl,
		contentEl,
		buttons: () => modalEl.querySelectorAll(".modal-button-container button").map((el) => el.textContent),
		answer: async () => {
			await setImmediate();
			return answer;
		},
		changes: () => contentEl.querySelectorAll(".cs-note-change-list li").map((li) => li.textContent),
		lines: () => contentEl.querySelectorAll(".cs-note-change-line").map(lineText),
		cards,
		titles: () => cards().map((card) => card.querySelector(".cs-option-box-title")!.textContent),
		desc: (card: FakeElement) => card.querySelector(".cs-option-box-desc")?.textContent,
		chosen: () =>
			contentEl
				.querySelectorAll(".cs-option-box.is-selected")
				.map((el) => el.querySelector(".cs-option-box-title")!.textContent),
		save: () => button(t("editor.saveChanges")).fire("click"),
		cancel: () => button(t("editor.cancel")).fire("click"),
		escape: () => modal.onClose(),
	};
}

function modalInput(
	callout: CalloutDefinition,
	state: NoteChangeFormState,
	counts: Map<string, IdNoteStats> | null,
): NoteChangesModalInput {
	const pending = pendingOf(callout, state);
	const question = noteChangeQuestion(pending, counts);
	assert.ok(question);
	const saved = { ...callout, id: state.calloutId, displayName: state.displayName, aliases: [...state.aliases] };
	return { question, pending, saved };
}

describe("the window", () => {
	const callout = def({ id: "abstract2", displayName: "Abstract2", aliases: ["test"] });

	it("asks about those callouts when the notes could not all be counted", () => {
		const h = open(modalInput(callout, form(), null));
		assert.equal(h.lines()[1], `${t("noteChanges.affectsUnknown")}\nWhat should happen to those callouts?`);
	});
});

describe("askNoteChanges", () => {
	it("reads no note when the edit cannot reach one", async () => {
		const registry = new CalloutRegistry();
		registry.load({ callouts: [def({ id: "plain" })] });
		let reads = 0;
		const app = {
			vault: {
				getMarkdownFiles: () => {
					reads++;
					return [];
				},
			},
		} as unknown as App;
		const answer = await askNoteChanges({
			app,
			registry,
			existingId: "plain",
			state: form({ calloutId: "plain", displayName: "plain" }),
			moves: [],
			stillWanted: () => true,
			open: () => assert.fail("nothing to ask"),
		});
		assert.equal(answer?.rewrite.size, 0);
		assert.equal(reads, 0);
	});

	it("opens the window only for what the notes hold", async () => {
		const registry = new CalloutRegistry();
		registry.load({ callouts: [def({ id: "x", aliases: ["used", "unused"] })] });
		const notes = new Map([["a.md", "> [!used] Used"]]);
		const handles = [...notes.keys()].map((path) => ({ path }));
		const app = {
			vault: {
				getMarkdownFiles: () => handles,
				getAbstractFileByPath: (path: string) => handles.find((file) => file.path === path) ?? null,
				cachedRead: (file: { path: string }) => Promise.resolve(notes.get(file.path)!),
			},
		} as unknown as App;
		let asked: NoteChangesModalInput | undefined;
		await askNoteChanges({
			app,
			registry,
			existingId: "x",
			state: form({ calloutId: "x", displayName: "x" }),
			moves: [],
			stillWanted: () => true,
			open: (input) => {
				asked = input;
				return Promise.resolve(null);
			},
		});
		assert.deepEqual(
			asked?.question.ids.map(({ leaving }) => leaving.id),
			["used"],
		);
	});

	it("does not ask about a save the editor has moved on from", async () => {
		const registry = new CalloutRegistry();
		registry.load({ callouts: [def({ id: "x", aliases: ["used"] })] });
		const note = { path: "a.md" };
		const app = {
			vault: {
				getMarkdownFiles: () => [note],
				getAbstractFileByPath: () => note,
				cachedRead: () => Promise.resolve("> [!used] Used"),
			},
		} as unknown as App;
		const answer = await askNoteChanges({
			app,
			registry,
			existingId: "x",
			state: form({ calloutId: "x", displayName: "x" }),
			moves: [],
			stillWanted: () => false,
			open: () => assert.fail("the editor moved on"),
		});
		assert.equal(answer, null);
	});
});
