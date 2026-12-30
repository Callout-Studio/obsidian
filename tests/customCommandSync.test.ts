/**
 * tests/customCommandSync.test.ts — `CustomCommandManager.syncAll()`.
 *
 * The whole feature is this one sweep. It is subscribed to `registry.onChange`,
 * an event that carries no payload — a listener cannot tell a delete from an
 * update from an add, and a callout id "rename" is really a remove followed by
 * an add — so per-event handlers are not merely inconvenient here, they are
 * impossible. Re-deriving the desired set from the registry converges from any
 * starting state instead, which is what makes deletion, auto-pruning, editing,
 * importing, startup and re-enabling one code path.
 *
 * Three properties follow, and each is load-bearing:
 *
 * - **Idempotence.** Running it twice must leave Obsidian's command list — and
 *   the manager's own bookkeeping — exactly where the first run did. A sweep
 *   that re-registered on every change would fire on every colour tweak.
 * - **Only a changed rendered *name* re-registers.** `addCommand` mutates its
 *   argument and appends an unload callback that only unwinds on unload, so a
 *   needless call leaks both; and the id must stay the same across a real
 *   re-registration, because that is what keeps the user's hotkey.
 * - **A command is a claim on a callout.** When the callout goes, the command
 *   goes with it — loudly once the plugin is running, quietly at startup, where
 *   dropping entries is expected housekeeping rather than news.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import type { Command } from "obsidian";
import { CustomCommandManager } from "../src/editor/CustomCommandManager";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { obsidianCommandId } from "../src/utils/customCommands";
import type { CalloutDefinition, CustomCommand } from "../src/types";
import { asEditor, editor } from "./support/fakeEditor";
import { blankLiterals, pluginSourceFiles, readRepoFile, report } from "./support/sourceScan";

/* -------------------------------------------------------------------------- */
/* Harness                                                                    */
/* -------------------------------------------------------------------------- */

type Host = ConstructorParameters<typeof CustomCommandManager>[0];

interface Harness {
	registry: CalloutRegistry;
	manager: CustomCommandManager;
	/** Every `addCommand` payload, in call order. */
	added: Command[];
	/** Every id handed to `removeCommand`, in call order. */
	removed: string[];
	/** How many times settings were written. */
	saves: number;
	commands: CustomCommand[];
	/** Forget what has been recorded so far, without resetting the manager. */
	clear(): void;
}

/**
 * Notices raised by anything under test, newest last. The stub `Notice` records
 * into whatever array is parked on this global (see tests/support/obsidianStub.ts),
 * so installing it once at module scope is enough; suites that assert on it
 * clear it themselves at the point they start caring.
 */
const notices: string[] = [];
(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;

function harness(): Harness {
	const registry = new CalloutRegistry();
	registry.load(null);
	const added: Command[] = [];
	const removed: string[] = [];
	const state = { saves: 0 };

	const plugin = {
		registry,
		settings: registry.settings,
		saveSettings: () => {
			state.saves++;
			return Promise.resolve();
		},
		addCommand: (command: Command) => {
			added.push(command);
			return command;
		},
		removeCommand: (id: string) => void removed.push(id),
	};

	return {
		registry,
		manager: new CustomCommandManager(plugin as unknown as Host),
		added,
		removed,
		get saves() {
			return state.saves;
		},
		commands: registry.settings.customCommands,
		clear() {
			added.length = 0;
			removed.length = 0;
		},
	};
}

function addCallout(registry: CalloutRegistry, over: Partial<CalloutDefinition> = {}): void {
	registry.add({
		id: "quiet",
		displayName: "Quiet",
		icon: { type: "lucide", value: "pencil" },
		colorLight: "#336699",
		colorDark: "#88bbee",
		foldable: false,
		defaultFolded: false,
		builtIn: false,
		source: "user",
		...over,
	});
}

/** Push a command straight into settings, bypassing `add()`'s own sweep. */
function seed(h: Harness, over: Partial<CustomCommand> = {}): CustomCommand {
	const command: CustomCommand = {
		id: "cc-1",
		calloutId: "quiet",
		role: "regular",
		action: "insert",
		...over,
	};
	h.registry.settings.customCommands.push(command);
	return command;
}

const idsOf = (commands: Command[]): string[] => commands.map((c) => c.id);

/* -------------------------------------------------------------------------- */
/* Idempotence                                                                */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* What does and does not cause churn                                          */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* Dropping what cannot survive                                                */
/* -------------------------------------------------------------------------- */

describe("syncAll — dropping commands", () => {
	it("drops only the broken entries, never the whole list", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h, { id: "cc-1" });
		h.registry.settings.customCommands.push({
			id: "cc-bad",
			calloutId: "quiet",
			role: "banana",
		} as unknown as CustomCommand);
		seed(h, { id: "cc-2", role: "inline" });

		h.manager.syncAll();

		assert.deepStrictEqual(idsOf(h.added), [obsidianCommandId("cc-1"), obsidianCommandId("cc-2")]);
		assert.deepStrictEqual(
			h.registry.settings.customCommands.map((c) => c.id),
			["cc-1", "cc-2"],
		);
	});

	it("never raises a notice for a malformed entry — that is a log line", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h);
		h.manager.syncAll();
		notices.length = 0;

		h.registry.settings.customCommands.push(null as unknown as CustomCommand);
		h.manager.syncAll();

		assert.deepStrictEqual(notices, []);
	});

	it("does not write settings when only a command target is missing", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h);
		h.manager.syncAll();
		const before = h.saves;

		h.registry.remove("quiet");
		h.manager.syncAll();

		assert.strictEqual(h.saves, before);
	});

	it("saves nothing when there was nothing to drop", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h);
		h.manager.syncAll();
		const before = h.saves;

		h.manager.syncAll();
		assert.strictEqual(h.saves, before);
	});
});

/* -------------------------------------------------------------------------- */
/* Rename                                                                      */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* The list API                                                                */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* Renaming the block commands, on data that predates the new wording          */
/* -------------------------------------------------------------------------- */

/**
 * Block commands were renamed to say which format they write — `Wrap in X
 * callout` became `Wrap in X block callout` — after users already had them
 * saved, and with hotkeys already hanging off them.
 *
 * There is deliberately no migration, and this section is the argument for why
 * one would be wrong rather than merely unnecessary. A stored command carries
 * no name: `CustomCommand` is identity plus configuration, and `describeCommand`
 * renders the label fresh on every sweep — the same mechanism that already made
 * a callout rename reach the palette. The Obsidian id is built from the *minted*
 * `id` alone, and Obsidian keys the user's hotkey off that id. So the upgrade is
 * nothing more than the ordinary startup sweep rendering a different string at
 * an unchanged id, and a migration that re-minted ids is the one thing that
 * would actually cost someone their shortcut.
 *
 * `seed()` is exactly the pre-upgrade on-disk shape — pushed straight into
 * settings, never through `add()`.
 */
describe("upgrading commands saved before block callouts named their format", () => {
	it("renames a stored wrap command in place, at the same id", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h, { action: "wrap" });

		h.manager.syncAll(); // the sweep a restart runs

		assert.strictEqual(h.added.length, 1, "registered once, not duplicated");
		assert.strictEqual(h.added[0]?.name, "Wrap in Quiet block callout");
		// The unchanged id is the whole backward-compatibility story: Obsidian's
		// hotkey table is keyed by it, so the same id is the kept shortcut. The
		// stub models no hotkeys, which makes the id the only evidence there is.
		assert.strictEqual(h.added[0]?.id, obsidianCommandId("cc-1"));
		assert.deepStrictEqual(h.removed, [], "nothing unregistered");
	});

	it("renames a stored insert command the same way", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h, { action: "insert" });

		h.manager.syncAll();

		assert.strictEqual(h.added.length, 1);
		assert.strictEqual(h.added[0]?.name, "Insert Quiet block callout");
		assert.strictEqual(h.added[0]?.id, obsidianCommandId("cc-1"));
	});

	it("rewrites nothing on disk", () => {
		// A migration would rewrite the stored records; there is nothing in them
		// to migrate. The entry must come back out untouched, and unsaved — a
		// vault write is a sync event, and this one would buy nothing.
		const h = harness();
		addCallout(h.registry);
		seed(h, { action: "wrap" });

		h.manager.syncAll();

		assert.deepStrictEqual(h.registry.settings.customCommands, [
			{ id: "cc-1", calloutId: "quiet", role: "regular", action: "wrap" },
		]);
		assert.strictEqual(h.saves, 0);
	});

	it("leaves no duplicate behind on later sweeps", () => {
		const h = harness();
		addCallout(h.registry);
		seed(h, { action: "wrap" });
		h.manager.syncAll();
		h.clear();

		h.manager.syncAll();
		h.manager.syncAll();

		assert.deepStrictEqual(h.added, [], "already converged");
		assert.deepStrictEqual(h.removed, []);
	});

	it("upgrades every stored block command, not just the first", () => {
		const h = harness();
		addCallout(h.registry);
		addCallout(h.registry, { id: "loud", displayName: "Loud" });
		seed(h, { id: "cc-1", calloutId: "quiet", action: "wrap" });
		seed(h, { id: "cc-2", calloutId: "loud", action: "insert" });

		h.manager.syncAll();

		assert.deepStrictEqual(
			h.added.map((command) => command.name),
			["Wrap in Quiet block callout", "Insert Loud block callout"],
		);
		assert.deepStrictEqual(idsOf(h.added), [obsidianCommandId("cc-1"), obsidianCommandId("cc-2")]);
	});

	it("names a stored heading or inline command for its explicit action", () => {
		// A name that did not move must not cost a re-registration, which is
		// what the second sweep here checks.
		const h = harness();
		addCallout(h.registry);
		seed(h, { id: "cc-h", role: "heading", headingLevel: 3 });
		seed(h, { id: "cc-i", role: "inline" });

		h.manager.syncAll();

		assert.deepStrictEqual(
			h.added.map((command) => command.name),
			["Insert H3 Quiet heading callout", "Insert Quiet inline callout"],
		);

		h.clear();
		h.manager.syncAll();
		assert.deepStrictEqual(h.added, []);
		assert.deepStrictEqual(h.removed, []);
	});
});

describe("upgrading heading and inline commands saved before they had an action", () => {
	/** What a released version stored: no `action` on these two roles. */
	const legacy = (h: Harness): void => {
		h.registry.settings.customCommands.push(
			{ id: "cc-h", calloutId: "quiet", role: "heading", headingLevel: 2 },
			{ id: "cc-i", calloutId: "quiet", role: "inline" },
		);
	};

	it("renames them Wrap in place, at the same id", () => {
		// They always took the line or selection they ran on, which is Wrap, so
		// the name says so now. The unchanged id is the kept hotkey.
		const h = harness();
		addCallout(h.registry);
		legacy(h);

		h.manager.syncAll();

		assert.deepStrictEqual(
			h.added.map((command) => command.name),
			["Wrap in H2 Quiet heading callout", "Wrap in Quiet inline callout"],
		);
		assert.deepStrictEqual(idsOf(h.added), [obsidianCommandId("cc-h"), obsidianCommandId("cc-i")]);
		assert.deepStrictEqual(h.removed, []);
	});

	it("rewrites nothing on disk", () => {
		const h = harness();
		addCallout(h.registry);
		legacy(h);

		h.manager.syncAll();

		assert.deepStrictEqual(h.registry.settings.customCommands, [
			{ id: "cc-h", calloutId: "quiet", role: "heading", headingLevel: 2 },
			{ id: "cc-i", calloutId: "quiet", role: "inline" },
		]);
		assert.strictEqual(h.saves, 0);
	});

	it("keeps writing what they always wrote", () => {
		const h = harness();
		addCallout(h.registry);
		legacy(h);
		h.manager.syncAll();
		const [heading, inline] = h.added;

		const line = editor("My title");
		heading!.editorCallback!(asEditor(line), {} as never);
		assert.strictEqual(line.getValue(), "## [!quiet] My title");

		const pill = editor("before after");
		pill.setCursor({ line: 0, ch: 7 });
		inline!.editorCallback!(asEditor(pill), {} as never);
		assert.strictEqual(pill.getValue(), "before [!quiet] after");
	});

	it("still re-registers a renamed callout at the same id", () => {
		// The hotkey-preserving path, re-checked with the new wording in place:
		// the name moves, the id does not.
		const h = harness();
		addCallout(h.registry);
		seed(h, { action: "wrap" });
		h.manager.syncAll();
		h.clear();

		h.registry.update("quiet", { displayName: "Hush" });
		h.manager.syncAll();

		assert.deepStrictEqual(h.removed, [obsidianCommandId("cc-1")]);
		assert.deepStrictEqual(idsOf(h.added), [obsidianCommandId("cc-1")]);
		assert.strictEqual(h.added[0]?.name, "Wrap in Hush block callout");
	});
});

/* -------------------------------------------------------------------------- */
/* Running one                                                                 */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* A callout is not a command                                                 */
/* -------------------------------------------------------------------------- */

describe("command registration stays centralized", () => {
	/** Built-ins and user-built commands each have one registration owner. */
	const CALLERS = ["src/editor/commands.ts", "src/editor/CustomCommandManager.ts"];

	it("keeps addCommand to the built-in and user-command owners", () => {
		const offenders = pluginSourceFiles()
			.filter((f) => !CALLERS.includes(f.path))
			.filter((f) => /\.addCommand\s*\(/.test(blankLiterals(f.text)))
			.map((f) => f.path);
		assert.deepEqual(
			offenders,
			[],
			report(
				"addCommand belongs to commands.ts (all built-ins) and CustomCommandManager.ts (the user's list). Unexpected registration callers:",
				offenders,
			),
		);
	});

	it("keeps every built-in registration path routed through the declared id list", () => {
		const fixedCommands = blankLiterals(readRepoFile("src/editor/commands.ts"));
		const callSites = fixedCommands.match(/plugin\.addCommand\s*\(/g) ?? [];
		assert.equal(
			callSites.length,
			3,
			"the only built-in addCommand paths should be startup, name refresh and re-enable; add new ids to FIXED_COMMAND_IDS instead",
		);
	});

	it("never reaches the registry's callout list from a registration site", () => {
		const offenders: string[] = [];
		for (const path of CALLERS) {
			const text = blankLiterals(readRepoFile(path));
			// `getAll()` is legitimate for *naming* (isKnownDisplayName); iterating
			// it to register is not, and a `for` over it is what that looks like.
			if (/for\s*\([^)]*of\s+[^)]*registry[\s\S]{0,40}\.(getAll|getBuiltIn|getUserDefined)\(/.test(text)) {
				offenders.push(path);
			}
		}
		assert.deepEqual(
			offenders,
			[],
			report("A registration sweep must iterate settings.customCommands, never the registry:", offenders),
		);
	});
});

describe("a command the theme has temporarily taken over", () => {
	/**
	 * A theme callout has one format, Block, so a *heading* or *inline* command
	 * aimed at one would write markdown Callout Studio then leaves as literal
	 * text — a command that visibly does the wrong thing.
	 *
	 * Which makes the shape of the fix load-bearing. Everything else `syncAll`
	 * drops is dropped for good: the filter it uses is written straight back to
	 * `settings.customCommands`. Theme ownership is temporary and reversible, so
	 * suspension has to happen *after* that filter — the command stays in the
	 * file, leaves the palette, and comes back at the same id, which is what
	 * keeps the user's own hotkey pointing at it.
	 */
	const suspended = (role: "heading" | "inline" = "heading") => {
		const h = harness();
		addCallout(h.registry, { id: "recite", displayName: "Recite" });
		seed(h, { calloutId: "recite", role, action: undefined });
		h.manager.syncAll();
		h.clear();
		h.registry.setThemeOwnedIds(new Set(["recite"]));
		h.manager.syncAll();
		return h;
	};

	it("leaves the command palette", () => {
		const h = suspended();
		assert.deepStrictEqual(h.removed, [obsidianCommandId("cc-1")]);
		assert.deepStrictEqual(h.added, []);
	});

	it("stays in settings — this is the whole point", () => {
		const h = suspended();
		assert.strictEqual(h.registry.settings.customCommands.length, 1);
		assert.strictEqual(h.registry.settings.customCommands[0]?.role, "heading");
	});

	it("is not reported as a command whose callout went missing", () => {
		// It counts as neither `invalidCount` nor `missingCount`, so there is no
		// Notice and no settings write: nothing has gone wrong.
		notices.length = 0;
		const h = suspended();
		assert.deepStrictEqual(notices, []);
		assert.strictEqual(h.saves, 0);
	});

	it("comes back at the same id when the theme lets go", () => {
		// Obsidian keys the user's hotkey by the command id, so re-registering
		// there is what makes the binding survive the round trip.
		const h = suspended();
		h.clear();
		h.registry.setThemeOwnedIds(new Set());
		h.manager.syncAll();
		assert.strictEqual(h.added.length, 1);
		assert.strictEqual(h.added[0]?.id, obsidianCommandId("cc-1"));
		assert.deepStrictEqual(h.removed, []);
	});

	it("suspends an inline command too", () => {
		assert.deepStrictEqual(suspended("inline").added, []);
	});

	it("never suspends a Block command — the theme draws those itself", () => {
		const h = harness();
		addCallout(h.registry, { id: "recite" });
		seed(h, { calloutId: "recite", role: "regular", action: "wrap" });
		h.registry.setThemeOwnedIds(new Set(["recite"]));
		h.manager.syncAll();
		assert.strictEqual(h.added.length, 1);
	});
});
