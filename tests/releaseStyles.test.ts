/**
 * tests/releaseStyles.test.ts — the `styles.css` a release carries.
 *
 * The one in the repository is written for the next person to edit it: most of
 * its bytes are comments. Obsidian downloads and parses the file on every
 * device, so a release carries a copy without them, and that copy must style
 * exactly what the source does.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, it } from "node:test";
import { stripCssComments } from "../scripts/lib/css.mjs";
import { readRepoFile } from "./support/sourceScan";

const { transformSync } = createRequire(import.meta.url)("esbuild") as typeof import("esbuild");
const { parse } = createRequire(import.meta.url)("yaml") as typeof import("yaml");

/** What a stylesheet says, in one spelling, whatever its comments and spacing. */
const meaning = (css: string): string => transformSync(css, { loader: "css", minifyWhitespace: true }).code;

describe("stripCssComments", () => {
	it("removes comments and the lines they leave empty", () => {
		assert.equal(
			stripCssComments("/* head\n   more */\n\n.a {\n\t/* why */\n\tcolor: red; /* tail */\n}\n"),
			".a {\n\tcolor: red;\n}\n",
		);
	});

	it("leaves a string that looks like a comment alone", () => {
		const css = ".a::before { content: \"/* not */\"; }\n.b::before { content: '/*'; }\n.c { color: red; }\n";
		assert.equal(stripCssComments(css), css);
	});

	it("knows an escaped quote does not end a string", () => {
		const css = '.a::before { content: "\\"/* x */"; }\n';
		assert.equal(stripCssComments(css), css);
	});

	it("leaves an unquoted url alone", () => {
		const css = ".a { background: url(data:image/svg+xml,/*x*/); }\n";
		assert.equal(stripCssComments(css), css);
	});

	it("is not confused by an apostrophe in a comment", () => {
		assert.equal(stripCssComments("/* don't */\n.a { color: red; }\n/* it's */\n"), ".a { color: red; }\n");
	});

	it("keeps two words apart when only a comment stood between them", () => {
		assert.equal(stripCssComments(".a/**/.b { margin: 1px/**/2px; }\n"), ".a.b { margin: 1px 2px; }\n");
		assert.equal(stripCssComments(".a { margin: 1px/* a *//* b */2px; }\n"), ".a { margin: 1px 2px; }\n");
	});

	it("refuses a comment or a string that nothing closes", () => {
		assert.throws(() => stripCssComments(".a {} /* open"), /comment/);
		assert.throws(() => stripCssComments('.a { content: "open; }\n'), /string/);
	});
});

describe("the released styles.css", () => {
	const source = readRepoFile("styles.css");
	const released = stripCssComments(source);

	it("has no comment and says the same as the source", () => {
		assert.equal(meaning(released), meaning(source));
		assert.ok(released.length < source.length / 2, "most of styles.css is comments");
		assert.equal(stripCssComments(released), released);
	});

	it("is what release.yml measures, attests and uploads", () => {
		const workflow = parse(readRepoFile(".github/workflows/release.yml")) as {
			jobs: { release: { steps: { name?: string; run?: string; with?: Record<string, unknown> }[] } };
		};
		const step = (name: string) => {
			const found = workflow.jobs.release.steps.find((candidate) => candidate.name === name);
			assert.ok(found, `release.yml has no step "${name}"`);
			return found;
		};
		assert.equal(step("Attest styles.css").with?.["subject-path"], "dist/styles.css");
		const files = String(step("Create release").with?.files).trim().split(/\s+/);
		assert.deepEqual(files, ["main.js", "dist/styles.css", "manifest.json"]);

		const limit = Number(/^styles_limit=(\d+)\b/m.exec(step("Check bundle size").run ?? "")?.[1]);
		assert.ok(limit > 0, "release.yml has no `styles_limit=<bytes>`");
		const size = Buffer.byteLength(released);
		assert.ok(
			size <= limit,
			`the released styles.css is ${size} bytes, over the ${limit}-byte limit in release.yml`,
		);
	});

	it("is written by the production build", () => {
		assert.match(readRepoFile("scripts/esbuild.config.mjs"), /writeReleaseStyles\(root\)/);
	});
});
