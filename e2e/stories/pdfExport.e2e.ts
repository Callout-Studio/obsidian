/**
 * e2e/stories/pdfExport.e2e.ts — a note with callouts, printed with Obsidian's own Export to
 * PDF. The file is read back, and on the paper each callout has the look it has on the screen:
 * its colors, and its icon, which the print window gets in another way.
 */
import type { CalloutDefinition } from "../../src/types";
import { addCallouts, ownCallout } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { openNote } from "../support/notes";
import { exportPdf, type Printed, readPrinted } from "../support/pdf";
import { drawIn } from "../support/themes";
import { story } from "../support/story";
import assert from "node:assert/strict";

const make = (id: string, look: Partial<CalloutDefinition> = {}): CalloutDefinition => ({
	...ownCallout(id, id),
	...look,
});
const CALLOUTS = [
	make("emoji"),
	make("bean", { icon: { type: "lucide", value: "bean" } }),
	make("bare", { hideIcon: true }),
	make("sweep", {
		bgGradient: {
			angleDeg: 90,
			toColorLight: "#ffd0d0",
			toColorDark: "#502020",
			textGradient: true,
			textToColorLight: "#cc0000",
			textToColorDark: "#ff8888",
		},
	}),
];

/** Each callout, under the title it is read by. */
const NOTE = `> [!emoji] Emoji

## [!emoji] Heading

An [!emoji]{pill} and *a [!emoji]{slanted}* one

> [!bean] Bean

> [!bean|pink] Pink

## [!bean|pink] Pinkish

> [!bean|hide-icon] Plain

## [!bean|hide-icon] Iconless

> [!sweep] Swept

## [!sweep] Sweeping

An [!sweep]{swarm} and a [!sweep] too

> [!bare] Bare

> [!nobody] Unknown

> [!tip] Tip
`;

/** An icon in the callout's own color, or in the many of an emoji. */
type Icon = "own" | "emoji" | "none";
const PRINTED: Record<string, [title: string, icon: Icon]> = {
	Emoji: ["#336699", "emoji"],
	Heading: ["#336699", "emoji"],
	pill: ["#336699", "emoji"],
	slanted: ["#336699", "emoji"],
	Bean: ["#336699", "own"],
	Pink: ["#e91e63", "own"],
	Pinkish: ["#e91e63", "own"],
	Plain: ["#336699", "none"],
	Iconless: ["#336699", "none"],
	Swept: ["#336699 to #cc0000", "emoji"],
	Sweeping: ["#336699 to #cc0000", "emoji"],
	swarm: ["#336699 to #cc0000", "emoji"],
	sweep: ["#336699 to #cc0000", "emoji"],
	Bare: ["#336699", "none"],
	Unknown: ["#086ddd", "own"],
	Tip: ["#00bfbc", "own"],
};

const readIcon = ({ title, icon }: Printed): Icon =>
	icon.length === 0 ? "none" : icon.length === 1 && icon[0] === title ? "own" : "emoji";

/** Print the note as `open` shows it, and check every callout on the paper. */
async function checkPrint(open: () => Promise<void>): Promise<void> {
	const printed = await readPrinted(await exportPdf(open), Object.keys(PRINTED));
	const table = Object.entries(printed).map(([title, look]) => [title, look && [look.title, readIcon(look)]]);
	assert.deepEqual(Object.fromEntries(table), PRINTED);
	for (const [title, look] of Object.entries(printed)) assert.notEqual(look?.background, "#ffffff", title);
}

story(
	"Export to PDF",
	() => {
		it("prints every callout with its colors and its icon", async () => {
			await closeWelcome();
			await addCallouts(...CALLOUTS);
			await checkPrint(() => openNote("Print.md", NOTE, "reading"));
		});

		it("prints the same from Live Preview", async () => {
			await checkPrint(() => openNote("Print.md", NOTE, "live preview"));
		});

		it("prints in light colors while Obsidian is dark", async () => {
			await checkPrint(async () => {
				await openNote("Print.md", NOTE, "live preview");
				await drawIn("dark");
			});
		});
	},
	{ only: "computer" },
);
