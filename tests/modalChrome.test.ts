/**
 * tests/modalChrome.test.ts — every window of the plugin wears one shell
 * (settings/modalChrome.ts): Obsidian's own for long dialogs, a title, and a button bar
 * whose Cancel Obsidian knows as one.
 *
 * These are rules about the source, so that they hold for a window nobody has written
 * yet: a test per window would only cover the ones somebody remembered. How the windows
 * look and close is in the stories that open them (e2e/stories).
 */
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/* -------------------------------------------------------------------------- */
/* 130 — every modal wears it, and every modal names itself                   */
/* -------------------------------------------------------------------------- */

const SRC = join(process.cwd(), "src");

function tsFilesUnder(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...tsFilesUnder(path));
		else if (entry.name.endsWith(".ts")) out.push(path);
	}
	return out;
}

/** Every source file declaring a window, with its text. */
const modalFiles = tsFilesUnder(SRC)
	.map((path) => ({
		path,
		name: path.slice(SRC.length + 1),
		text: readFileSync(path, "utf8"),
	}))
	.filter((f) => /\bclass\s+\w+\s+extends\s+Modal\b/.test(f.text));

/**
 * The one window that opts out, and the only one allowed to. It is a splash: it
 * removes the title band outright and carries its name as a hero heading in its
 * own left column instead.
 */
const SPLASH = "settings/WelcomeModal.ts";

describe("every Modal in the project wears the chrome", () => {
	it("found the modals at all", () => {
		// Guards the scan itself: a broken pattern would make every assertion
		// below vacuously true.
		assert.ok(modalFiles.length >= 15, `only ${modalFiles.length} modal files found — has the scan drifted?`);
		assert.ok(modalFiles.some((f) => f.name === SPLASH));
	});

	for (const file of modalFiles) {
		if (file.name === SPLASH) continue;

		it(`${file.name} calls applyModalChrome`, () => {
			assert.match(file.text, /\bapplyModalChrome\s*\(/);
		});

		it(`${file.name} gives the window a title`, () => {
			// Either spelling reaches the same band. Skipping it leaves
			// Obsidian's empty `.modal-title` behind — a padded band over
			// nothing — so the omission is visible the first time it opens.
			assert.match(file.text, /\.setTitle\(|titleEl\.setText\(/);
		});
	}

	it(`${SPLASH} opts out deliberately, and says so`, () => {
		// Pinned from the other side: were the splash to start wearing the
		// chrome, this rule would silently become one nothing exercises.
		const splash = modalFiles.find((f) => f.name === SPLASH);
		assert.ok(splash);
		assert.doesNotMatch(splash.text, /\bapplyModalChrome\b/);
		assert.match(splash.text, /titleEl\.remove\(\)/);
	});
});

describe("the chrome is the ONLY way to hang it", () => {
	// Each of these classes is a contract with `styles.css`; a window that hung
	// one itself would be re-implementing the shell, which is the state this
	// module exists to have ended.
	for (const cls of [
		"cs-modal",
		"mod-scrollable-content",
		"modal-button-container",
		"mod-cancel",
		"cs-modal-container",
		"cs-modal-stacked",
	]) {
		it(`only modalChrome.ts writes "${cls}"`, () => {
			const others = tsFilesUnder(SRC)
				.filter((p) => !p.endsWith(join("settings", "modalChrome.ts")))
				.filter((p) => readFileSync(p, "utf8").includes(`"${cls}"`))
				.map((p) => p.slice(SRC.length + 1));
			assert.deepStrictEqual(others, []);
		});
	}
});

describe("every Cancel goes through addCancelButton", () => {
	// A Cancel made by hand would miss `mod-cancel`, and on a phone it would
	// then stack above the main action instead of under it.
	it("no source file builds a Cancel button itself", () => {
		const handMade = tsFilesUnder(SRC)
			.filter((p) => !p.endsWith(join("settings", "modalChrome.ts")))
			.filter((p) => /createEl\(\s*"button"\s*,\s*\{[^}]*text:[^}]*[cC]ancel/.test(readFileSync(p, "utf8")))
			.map((p) => p.slice(SRC.length + 1));
		assert.deepStrictEqual(handMade, []);
	});
});

describe("ConfirmModal's title is compiler-enforced", () => {
	// The window is generic — only the caller knows what is being confirmed — so
	// a default heading would be vague on every one of them, and an optional one
	// would quietly let the next caller ship a headerless dialog. A required
	// parameter is what keeps the invariant above true going forward, and it is
	// the reason the rule needs no runtime check on this window.
	const text = readFileSync(join(SRC, "settings", "ConfirmModal.ts"), "utf8");
	const ctor = /constructor\(([\s\S]*?)\)\s*\{/.exec(text)?.[1] ?? "";

	it("takes a title in the constructor", () => {
		assert.match(ctor, /\btitle:\s*string\b/);
	});

	it("does not let it be omitted", () => {
		assert.doesNotMatch(ctor, /\btitle\?/);
		assert.doesNotMatch(ctor, /\btitle:\s*string\s*=/);
	});
});

/* -------------------------------------------------------------------------- */
/* The CSS the classes exist to trigger                                       */
/* -------------------------------------------------------------------------- */

const css = readFileSync(join(process.cwd(), "styles.css"), "utf8");

/**
 * The same stylesheet with its comments taken out. `styles.css` explains itself
 * at length — including by naming rules that were *deleted* — so any assertion
 * about a selector being absent has to read the code and not the prose.
 */
const cssRules = css.replace(/\/\*[\s\S]*?\*\//g, "");

/** The declaration block of the first rule whose selector matches exactly. */
function ruleBody(selector: string): string {
	const at = cssRules.indexOf(`\n${selector} {`);
	assert.notStrictEqual(at, -1, `no rule for \`${selector}\``);
	const open = cssRules.indexOf("{", at);
	return cssRules.slice(open + 1, cssRules.indexOf("}", open));
}

describe("the shell is Obsidian's, with only the gaps it leaves filled in", () => {
	it("`.modal.cs-modal` names the inset and the surfaces, and leaves the box to Obsidian", () => {
		const body = ruleBody(".modal.cs-modal");
		assert.match(body, /--cs-modal-inset:\s*var\(--size-4-4\)/);
		assert.match(body, /--cs-surface:/);
		assert.match(body, /--cs-surface-raised:/);
		// Padding, overflow and the column are `mod-scrollable-content`'s.
		for (const property of ["padding", "overflow", "display", "flex-direction"]) {
			assert.doesNotMatch(body, new RegExp(`(^|[;\\s])${property}:`), property);
		}
	});

	it("draws no line under the title and no band of its own", () => {
		for (const gone of [".cs-modal > .modal-header", ".cs-modal > .modal-title", ".modal.cs-modal-wide"]) {
			assert.strictEqual(cssRules.includes(`${gone} {`) || cssRules.includes(`${gone},`), false, gone);
		}
	});

	it("moves 4px of the title's margin into the body, for the first row's focus ring", () => {
		assert.match(
			ruleBody(".modal.cs-modal.mod-scrollable-content > .modal-header"),
			/margin-bottom:\s*calc\(0\.75em - var\(--size-2-2\)\)/,
		);
		const content = ruleBody(".modal.cs-modal.mod-scrollable-content > .modal-content");
		assert.match(content, /padding-top:\s*var\(--size-2-2\)/);
		assert.match(content, /padding-inline:\s*var\(--cs-modal-inset\)/);
	});

	it("leaves the button bar and its buttons to Obsidian, but for the line over the bar", () => {
		// No size, padding, outline or dim of the plugin's own on them: the 40%
		// dim and the purple outline are gone on purpose (S5-03, S6-01).
		for (const hook of ["cs-modal-footer", "button.cs-btn-disabled", "button.cs-is-locked"]) {
			assert.strictEqual(cssRules.includes(hook), false, hook);
		}
		// The one rule on the bar takes the line away, and nothing else: the
		// padding Obsidian gives it is the gap above the buttons.
		const barRules = [...cssRules.matchAll(/([^{}]*\.modal-button-container[^{}]*)\{([^}]*)\}/g)];
		assert.strictEqual(barRules.length, 1, "more than one rule on the button bar");
		const [, selector, body] = barRules[0]!;
		assert.match(selector!, /\.cs-modal\.mod-scrollable-content > \.modal-button-container/);
		assert.match(selector!, /\.cs-scroll-body\.mod-scrollable-content > \.modal-button-container/);
		assert.strictEqual(body!.replace(/\s+/g, ""), "border-top:none;");
	});

	it("takes the line off the bar of every window that has one, and of no one else's", () => {
		// Obsidian's own long dialogs (Publish) and other plugins' keep theirs:
		// both selectors lead with a class only this plugin writes.
		for (const selector of cssRules.matchAll(/([^{}]*\.modal-button-container[^{}]*)\{/g)) {
			for (const part of selector[1]!.split(",")) {
				assert.match(part, /\.(cs-modal|cs-scroll-body)\./, part.trim());
			}
		}
	});

	it("has no headerless variant left to opt into", () => {
		// The class that used to hide the band is what let two unlabelled
		// windows ship. Don't bring it back — the stylesheet may still name it
		// in a comment saying exactly that, which is why this reads the rules.
		assert.strictEqual(cssRules.includes("cs-modal-no-title"), false);
	});
});
