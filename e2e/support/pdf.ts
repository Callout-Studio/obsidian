/**
 * e2e/support/pdf.ts — Obsidian's Export to PDF, and what is printed on the page: the file
 * is read back and drawn with the PDF reader that Obsidian has in it.
 */
import { $, browser } from "@wdio/globals";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { press } from "./story";

/** How a callout came out on the paper. Every color is `#rrggbb`. */
export interface Printed {
	/** The color of its title: two, when its first letter has another one than its last. */
	title: string;
	/** The colors that its icon is drawn with, those there are most of first; none when it has no icon. */
	icon: string[];
	/** The color behind it, right after its last letter. */
	background: string;
}

/** The system's Save window, where nobody can press, gives `file` from now on. */
const saveAs = (file: string): Promise<void> =>
	browser.execute((filePath) => {
		const electron = window as unknown as {
			require: (name: string) => { dialog?: object; remote?: { dialog: object } } | undefined;
		};
		// An Obsidian from an old installer has it in Electron itself.
		const dialog = electron.require("electron")?.remote?.dialog ?? electron.require("@electron/remote")!.dialog!;
		Object.assign(dialog, { showSaveDialog: () => Promise.resolve({ canceled: false, filePath }) });
	}, file);

/** Export the note that `open` puts on the screen, and give the file's contents. */
export async function exportPdf(open: () => Promise<void>): Promise<Buffer> {
	const file = path.join(await mkdtemp(path.join(tmpdir(), "callout-studio-")), "note.pdf");
	let contents = Buffer.alloc(0);
	/** Whether all of the file is there: it is made before it is written, and says where it ends. */
	const isWhole = async (): Promise<boolean> => {
		contents = await readFile(file).catch(() => contents);
		return contents.subarray(-32).includes("%%EOF");
	};
	// Obsidian 1.13 sometimes waits for its print window for ever, also without this plugin. It then
	// prints nothing more until it starts again.
	for (let attempt = 1; attempt <= 2 && !(await isWhole()); attempt++) {
		if (attempt > 1) await browser.reloadObsidian();
		await open();
		await saveAs(file);
		await browser.executeObsidianCommand("workspace:export-pdf");
		await press($(".modal .mod-cta"));
		await browser.waitUntil(isWhole, { timeout: 20_000 }).catch(() => undefined);
	}
	if (!(await isWhole())) throw new Error("no PDF was written");
	await $(".modal").waitForExist({ reverse: true });
	return contents;
}

/** For each of `titles`, how the callout with that title is drawn on the first page of `pdf`. */
export async function readPrinted(pdf: Buffer, titles: string[]): Promise<Record<string, Printed | null>> {
	return browser.executeObsidian(
		async ({ obsidian }, data, wanted) => {
			interface Item {
				str: string;
				width: number;
				height: number;
				transform: number[];
			}
			interface Page {
				getViewport(options: { scale: number }): { width: number; height: number };
				render(options: object): { promise: Promise<void> };
				getTextContent(): Promise<{ items: Item[] }>;
			}
			const SCALE = 4;
			const reader = (await obsidian.loadPdfJs()) as {
				getDocument(source: object): { promise: Promise<{ getPage(page: number): Promise<Page> }> };
			};
			const page = await (
				await reader.getDocument({ data: obsidian.base64ToArrayBuffer(data) }).promise
			).getPage(1);
			const viewport = page.getViewport({ scale: SCALE });
			const canvas = document.createElement("canvas");
			Object.assign(canvas, { width: viewport.width, height: viewport.height });
			const context = canvas.getContext("2d", { willReadFrequently: true })!;
			await page.render({ canvasContext: context, viewport }).promise;

			/** The colors in a box, most of it first, each with its part of the box. */
			const colors = (left: number, top: number, width: number, height: number): [string, number][] => {
				const { data: pixels } = context.getImageData(left, top, Math.max(1, width), Math.max(1, height));
				const counts = new Map<string, number>();
				for (let i = 0; i < pixels.length; i += 4) {
					const color = `#${[0, 1, 2].map((j) => pixels[i + j]!.toString(16).padStart(2, "0")).join("")}`;
					counts.set(color, (counts.get(color) ?? 0) + 1);
				}
				const all = pixels.length / 4;
				return [...counts].sort((a, b) => b[1] - a[1]).map(([color, count]) => [color, count / all]);
			};

			const channels = (color: string): number[] => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
			const distance = (one: string, other: string): number =>
				channels(one).reduce((sum, channel, i) => sum + Math.abs(channel - channels(other)[i]!), 0);

			/** Whether `color` lies between `one` and `other`, as on the edge of the one on the other. */
			const isMix = (color: string, one: string, other: string): boolean => {
				const part = Math.min(1, distance(color, other) / distance(one, other));
				const [from, to] = [channels(other), channels(one)];
				return channels(color).every(
					(channel, i) => Math.abs(from[i]! + (to[i]! - from[i]!) * part - channel) <= 4,
				);
			};

			const items = (await page.getTextContent()).items.filter((item) => item.str.trim());
			const read = (title: string): Printed | null => {
				// A title can be printed letter by letter.
				for (let first = 0; first < items.length; first++) {
					let text = "";
					let last = first;
					while (last < items.length && title.startsWith(text + items[last]!.str.trim())) {
						text += items[last++]!.str.trim();
						if (text === title) break;
					}
					if (text !== title) continue;
					const size = items[first]!.height * SCALE;
					const left = items[first]!.transform[4]! * SCALE;
					const right = (items[last - 1]!.transform[4]! + items[last - 1]!.width) * SCALE;
					const top = viewport.height - items[first]!.transform[5]! * SCALE - size;
					const background = colors(right + size * 0.1, top, size * 0.25, size)[0]![0];
					/** The colors in a box that are really drawn, the one with the most first. */
					const ink = (from: number, width: number): string[] => {
						// Not the paper, and not a border, which is hardly darker than what it is around.
						const drawn = colors(from, top, width, size * 1.2).filter(
							([color]) => color !== "#ffffff" && distance(color, background) > 60,
						);
						if (drawn.reduce((sum, [, part]) => sum + part, 0) < 0.01) return [];
						const [first, most] = drawn[0]!;
						// Little of a mix with what is behind it only smooths an edge.
						const isEdge = ([color, part]: [string, number]): boolean =>
							part < most / 4 && isMix(color, first, background);
						return drawn.filter((one) => !isEdge(one)).map(([color]) => color);
					};
					const letters = [ink(left, size / 2)[0]!, ink(right - size / 2, size / 2)[0]!];
					return {
						title: [...new Set(letters)].join(" to "),
						icon: ink(left - size * 1.9, size * 1.7),
						background,
					};
				}
				return null;
			};
			return Object.fromEntries(wanted.map((title) => [title, read(title)]));
		},
		pdf.toString("base64"),
		titles,
	);
}
