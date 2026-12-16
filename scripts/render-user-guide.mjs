/**
 * Render user-guide scenes from source as portable vector SVGs, entirely offline.
 * Requires an existing Playwright installation and locally installed Obsidian.
 * See docs/internals-docs/22-build-test-release.md, User-guide SVG renders.
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { exportSvg } from "./user-guide/vector-exporter.mjs";
import { outlineLanguageText } from "./user-guide/outline-language-text.mjs";
import { loadObsidianAssets } from "./user-guide/obsidian-assets.mjs";
import { verifyScene, verifySvg } from "./user-guide/verify-scene.mjs";
import { guideRuntimeOptions } from "./user-guide/guideRuntime.mjs";
import { settingsPageCss } from "./user-guide/settingsPageLayout.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { appCss, icons, glyphs, version } = loadObsidianAssets();
if (!version) throw new Error("Set OBSIDIAN_VERSION when supplying extracted Obsidian assets");
const pluginCss = readFileSync(path.join(root, "styles.css"), "utf8");
const themePath = process.env.GUIDE_THEME_CSS || path.resolve(root, "../../themes/AnuPpuccin/theme.css");
const themeCss = existsSync(themePath) ? readFileSync(themePath, "utf8").replace(/@import[^;]+;/g, "").replace(/@font-face\s*\{[^}]*\}/g, "") : null;
/**
 * Every guide picture is as wide as the docs site's text column (`--cs-reading`,
 * 40rem), and is framed like the code and Result boxes beside it (`--lightgray`
 * and `--cs-radius` in dark mode). So a picture lines up with them exactly, and
 * its text shows at its real size.
 */
const PICTURE_WIDTH = 640;
const FRAME = { stroke: "#303030", radius: 10 };
const pageCss = `
body { margin:0; padding:32px; overflow:hidden; background:var(--background-primary); }
/* A picture shows no scrollbar, and a page must not set room aside for one: a picker measures its scrollbar and insets its content by it, which cut 15px off both sides of its list when the browser reserved a classic scrollbar's gutter (scrollbar-gutter: stable). */
* { scrollbar-width:none; }
*, *::before, *::after { animation:none!important; transition:none!important; caret-color:transparent!important; }
.modal-container { position:static; padding:0; height:auto; min-height:0; }
.modal-bg { display:none; }
.modal { position:relative; margin:0; max-height:704px!important; }
.modal-content { min-height:0; }
.guide-note { box-sizing:border-box; height:auto; padding:20px; background:var(--background-primary); max-height:704px; overflow:auto; }
.guide-note .markdown-rendered { padding:0; }
.guide-outline { width:220px; padding:14px; align-self:flex-start; background:var(--background-secondary); border-radius:8px; }
.guide-outline .tree-item-inner { min-height:24px; }
.guide-autocomplete { box-sizing:border-box; padding:20px; background:var(--background-primary); }
.guide-autocomplete .cm-editor { font-size:18px; background:transparent; }
/* Obsidian's editor shows Markdown in its text font; CodeMirror's own default is Courier. */
.guide-autocomplete .cm-scroller { font-family:var(--font-text); }
.guide-autocomplete .cm-content { padding:12px 0; }
.guide-autocomplete .cm-line { padding:0; }
.guide-autocomplete .suggestion-container { position:static; width:390px; margin:8px 0 16px 24px; }
/* A sidebar view is pictured as the slice of Obsidian's window it lives in (scripts/user-guide/sidebarWindow.mjs): a note, cut off at the left edge, beside the right sidebar. */
.guide-window-clip { display:flex; height:100%; overflow:hidden; background:var(--background-primary); }
.guide-window-note { flex:1 1 0; min-width:0; overflow:hidden; }
.guide-window-note-header { height:var(--header-height); border-bottom:var(--tab-outline-width) solid var(--tab-outline-color); }
.guide-window-text { padding-top:28px; }
/* Placeholder text. Each line starts at the picture's edge, as if it began before it. */
.guide-window-line { height:9px; margin-bottom:13px; border-radius:0 5px 5px 0; background:var(--background-modifier-border); }
.guide-window-line.is-heading { height:15px; margin-bottom:22px; border-radius:0 8px 8px 0; }
.guide-window-line.is-last { margin-bottom:28px; }
.guide-window .workspace-split.mod-sidedock { flex:0 0 auto; width:340px; height:100%; border-inline-start:1px solid var(--divider-color); }
/* The ribbon button's picture: the window's left edge, with the button's tooltip over the note. */
.guide-ribbon { position:relative; height:300px; }
.guide-ribbon .workspace-ribbon { flex:0 0 var(--ribbon-width); height:100%; padding-top:12px; background:var(--background-secondary); border-inline-end:1px solid var(--divider-color); }
.guide-ribbon .side-dock-actions { display:flex; flex-direction:column; align-items:center; gap:6px; }
.guide-ribbon .side-dock-ribbon-action.is-active { background:var(--background-modifier-hover); color:var(--text-accent); }
.guide-ribbon-tooltip { position:absolute; padding:6px 10px; border-radius:var(--radius-s); background:var(--background-modifier-message); color:var(--text-on-accent); font-size:var(--font-ui-smaller); }
.guide-ribbon .guide-window-text { padding-inline-start:40px; }
/* The command palette: Obsidian's prompt, standing on its own. */
.prompt { position:static; max-height:none; margin:0; }
`;
// The guide's pictures: the scene's root is the whole picture, so it takes the
// picture's width and draws no edge of its own (the frame does).
const layoutCss = `${pageCss}${settingsPageCss({ width: PICTURE_WIDTH })}
#guide-scene { box-sizing:border-box; width:${PICTURE_WIDTH}px!important; min-width:0!important; max-width:none!important; margin:0!important; border:0!important; border-radius:0!important; box-shadow:none!important; }
.guide-settings-page .vertical-tab-content { padding-inline:20px; }
.guide-settings-page .vertical-tab-content:not(.setting-page) { padding-block:20px; }
.guide-settings-page .guide-first-box, .guide-settings-page .guide-first-box > .setting-item-heading { margin-top:0; padding-top:0; }
`;
/**
 * Pictures another renderer cuts by their coordinates, so they keep the wide
 * layout those coordinates were measured in. The store's image 05 and the
 * README's feature grid cut their Version history tile from this one
 * (scripts/store-bento/history-tile.mjs).
 */
const CUT_SOURCES = {
	"version-history": "assets/store-screenshots/desktop/components/05-history.svg",
};
const { outputFiles } = await build({
	entryPoints: [path.join(root, "scripts/user-guide/scenes.mjs")],
	bundle: true, write: false, format: "iife", globalName: "userGuideScenes",
	...guideRuntimeOptions(root),
});
const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE });
const output = path.join(root, "assets/user-guide");
mkdirSync(output, { recursive: true });
const requested = process.argv.slice(2), failures = [];
/** Mount one scene in its own page, check it, and write it as `file`. */
async function draw(name, file, css, exportOptions) {
	const page = await browser.newPage({ viewport: { width: 1200, height: 820 }, colorScheme: "dark" });
	try {
		const requests = [], errors = [];
		await page.route("**/*", route => { requests.push(route.request().url()); return route.abort(); });
		page.on("pageerror", error => errors.push(error.message));
		await page.setContent('<!doctype html><html><head></head><body class="theme-dark is-desktop"></body></html>');
		await page.addStyleTag({ content: appCss });
		if (name.startsWith("theme-")) {
			assert.ok(themeCss, "AnuPpuccin CSS is required for theme scenes; set GUIDE_THEME_CSS");
			await page.addStyleTag({ content: themeCss });
			await page.evaluate(css => { globalThis.__CS_GUIDE_THEME_CSS__ = css; }, themeCss);
		}
		await page.addStyleTag({ content: pluginCss });
		await page.addStyleTag({ content: css });
		await page.evaluate(({ artwork, glyphs, version }) => {
			globalThis.__CS_GUIDE_ICONS__ = artwork;
			globalThis.__CS_GUIDE_GLYPHS__ = glyphs;
			globalThis.__CS_GUIDE_OBSIDIAN_VERSION__ = version;
		}, { artwork: icons, glyphs, version });
		await page.addScriptTag({ content: outputFiles[0].text });
		const metadata = await page.evaluate(scene => userGuideScenes.mountScene(scene), name);
		await page.evaluate(selector => {
			const root = document.querySelector(selector);
			if (root.getBoundingClientRect().height > 704) {
				root.style.maxHeight = "704px"; root.style.overflow = "auto";
			}
			// A window that scrolls is cut wherever 704px falls. When that is through a
			// heading, only the tops of its letters show, which reads as a drawing
			// fault: end the window just above that heading instead.
			const scroller = root.querySelector(".modal-content");
			if (!scroller) return;
			const edge = scroller.getBoundingClientRect().bottom;
			for (const name of scroller.querySelectorAll(".setting-item-heading .setting-item-name")) {
				const { top, bottom } = name.getBoundingClientRect();
				// The letters fill about the middle half of their line.
				const letters = (bottom - top) / 4;
				if (edge <= top + letters || edge >= bottom - letters) continue;
				root.style.setProperty("max-height", `${Math.floor(root.getBoundingClientRect().height - (edge - top))}px`, "important");
				break;
			}
		}, metadata.selector);
		await verifyScene(page, name, metadata.selector);
		let svg = await exportSvg(page, metadata.selector, { ...metadata, ...exportOptions });
		// Keep non-Latin language names readable in viewers that do not have the
		// system UI fonts used by the browser fixture. rsvg-convert turns only
		// those labels into ordinary local SVG paths; all other text stays live.
		if (name === "language-selector") svg = await outlineLanguageText(page, svg);
		// An address the UI shows is only text; verifySvg refuses any reference that would load one.
		assert.ok(!/<(?:foreignObject|script|image)\b/i.test(svg), `${name}: SVG must be standalone vector artwork`);
		await verifySvg(page, svg, name);
		assert.deepEqual(errors, [], `${name}: browser errors`);
		assert.deepEqual(requests, [], `${name}: attempted network access`);
		writeFileSync(file, svg);
		console.log(`Rendered ${path.relative(root, file)} from plugin source (${Math.round(Buffer.byteLength(svg) / 1024)} KiB)`);
	} catch (error) { failures.push(name); console.error(`${name}: ${error.message}`); }
	await page.close();
}
try {
	// Read the exported registry in the browser; it imports production DOM code.
	const index = await browser.newPage();
	await index.addScriptTag({ content: outputFiles[0].text });
	const available = await index.evaluate(() => userGuideScenes.sceneNames);
	await index.close();
	const selected = requested.length ? requested.includes("--all") ? available : requested : available.filter(name => !name.startsWith("create-"));
	for (const name of selected) {
		assert.ok(available.includes(name), `Unknown scene: ${name}`);
		const file = path.join(output, `${name}.svg`);
		await draw(name, file, layoutCss, { padding: 0, frame: FRAME });
		if (CUT_SOURCES[name]) await draw(name, path.join(root, CUT_SOURCES[name]), `${pageCss}${settingsPageCss({ width: 850 })}`, { padding: 24 });
	}
} finally {
	await browser.close();
}
assert.deepEqual(failures, [], "Some user-guide scenes failed");
