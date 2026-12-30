/**
 * e2e/stories/popOutWindow.e2e.ts — a note in a window of its own (a computer's "Move to
 * new window"). It has a page of its own, so styles, icons, lists and menus have to get
 * there too, and a key that is pressed there belongs to another window.
 */
import { $, browser } from "@wdio/globals";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { pressMenuItem, rightClick } from "../support/menu";
import { openNote, readCallouts, readWriting } from "../support/notes";
import { inMainWindow } from "../support/settingsScreen";
import { eventually, eventuallyEach, readTexts, story, text } from "../support/story";

const PLUGIN = "callout-studio";
const NOTE = "Pop out.md";
const MARKDOWN = "> [!mine] Block\n\n## [!mine] Heading\n\nAn [!mine] inline\n";
const DRAWN = ["<block mine: Block>", "<heading mine: Heading>", "An <inline mine: Mine> inline"];
const MINE = { title: "Block", accent: "#336699", icon: "📌" };

/** Open `path` in a window of its own, and go there. */
async function popOut(path: string, mode: "preview" | "source"): Promise<void> {
	const before = await browser.getWindowHandles();
	await browser.executeObsidian(
		async ({ app }, notePath, state) => {
			const leaf = app.workspace.openPopoutLeaf({ size: { width: 800, height: 700 } });
			await leaf.openFile(app.vault.getFileByPath(notePath)!, { state: { mode: state }, active: true });
		},
		path,
		mode,
	);
	await browser.waitUntil(async () => (await browser.getWindowHandles()).length > before.length);
	const opened = (await browser.getWindowHandles()).find((handle) => !before.includes(handle));
	await browser.switchToWindow(opened!);
	await $(".workspace-leaf-content").waitForDisplayed();
}

async function closePopOut(): Promise<void> {
	await browser.closeWindow();
	await browser.switchToWindow((await browser.getWindowHandles())[0]!);
}

/** Put the note's text to `markdown` with the cursor at `‸`, and the keyboard in the pop-out. */
async function writeInPopOut(markdown: string): Promise<void> {
	await inMainWindow(() =>
		browser.executeObsidian(({ app }, text) => {
			const editor = app.workspace.activeEditor!.editor!;
			editor.setValue(text.replace("‸", ""));
			editor.setCursor(editor.offsetToPos(text.indexOf("‸")));
			editor.focus();
		}, markdown),
	);
}

story(
	"A note in a window of its own",
	() => {
		before(async () => {
			await closeWelcome();
			await addCallouts(ownCallout("mine", "Mine"));
			await openNote(NOTE, MARKDOWN, "reading");
		});

		it("draws every callout there as in the main window", async () => {
			await popOut(NOTE, "preview");
			await eventually(readDrawing, DRAWN);
			await eventually(() => readCallouts("mine"), [MINE]);
		});

		it("follows a callout that changes", async () => {
			await inMainWindow(() =>
				changeCallout("mine", { colorLight: "#aa3300", icon: { type: "emoji", value: "🍋" } }),
			);
			await eventually(() => readCallouts("mine"), [{ ...MINE, accent: "#aa3300", icon: "🍋" }]);
		});

		it("draws them again when the plugin was switched off and on", async () => {
			await inMainWindow(() => obsidianPage.disablePlugin(PLUGIN));
			await eventually(readDrawing, ["<block mine: Block>", "[!mine] Heading", "An [!mine] inline"]);
			await inMainWindow(() => obsidianPage.enablePlugin(PLUGIN));
			await eventually(readDrawing, DRAWN);
			await eventually(() => readCallouts("mine"), [{ ...MINE, accent: "#aa3300", icon: "🍋" }]);
			await closePopOut();
		});

		it("completes what is typed there, with each of its keys", async () => {
			await popOut(NOTE, "source");
			await eventuallyEach(
				{
					[Key.Enter]: "> [!warning] Warning\n> ‸",
					[Key.Tab]: "> [!warning‸]",
					"|": "> [!warning|‸]",
				},
				async (key) => {
					await writeInPopOut("‸");
					await browser.keys([..."> [!warn"]);
					await eventually(() => readTexts(".suggestion-item").then((rows) => rows.length > 0), true);
					await browser.keys(key);
					return () => inMainWindow(readWriting);
				},
			);
		});

		it("draws while it is edited there", async () => {
			await writeInPopOut(`‸\n\n${MARKDOWN}`);
			await eventually(readDrawing, DRAWN);
		});

		it("has the callout's menu there", async () => {
			await rightClick($(".cs-inline-callout"));
			await pressMenuItem(text("contextMenu.editCallout"));
			await $(".callout-studio-editor-modal").waitForDisplayed();
		});
	},
	{ only: "computer" },
);
