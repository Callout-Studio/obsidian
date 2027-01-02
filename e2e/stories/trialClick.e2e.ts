/** A trial: who moves the cursor after a click on a pill. */
import { $, browser } from "@wdio/globals";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readWriting } from "../support/notes";
import { isPhone, press, story } from "../support/story";

const CASES: [string, number][] = [
	["[!quiet][!quiet][!quiet]", 1],
	["[!quiet][!quiet]", 1],
	["[!quiet][!quiet]{two} x", 1],
	["[text][!quiet][!quiet]", 0],
	["see [!quiet] here", 0],
	["[!quiet]{one}[!quiet][!quiet]{two}", 2],
	["[!quiet] [!quiet]", 1],
];

interface Trial {
	trialWay: number;
	trialLog: string[];
	trialPointer?: boolean;
}

/** Keep every change of the selection, with who made it. */
const listen = (way: number): Promise<void> =>
	browser.executeObsidian(({ app }, chosen) => {
		const page = window as unknown as Trial;
		page.trialWay = chosen;
		page.trialLog = [];
		const view = (app.workspace.activeEditor!.editor as unknown as { cm: unknown }).cm as {
			dispatch: (...specs: unknown[]) => void;
			state: { selection: { main: { anchor: number; head: number } } };
			trialled?: boolean;
		};
		if (!view.trialled) {
			view.trialled = true;
			const dispatch = view.dispatch;
			view.dispatch = (...specs) => {
				const before = view.state.selection.main;
				dispatch(...specs);
				const after = view.state.selection.main;
				if (before.anchor === after.anchor && before.head === after.head) return;
				const stack = (new Error().stack ?? "").split("\n").slice(2, 9);
				page.trialLog.push(
					`${before.anchor}-${before.head} => ${after.anchor}-${after.head} ${stack.map((line) => line.trim()).join(" < ")}`,
				);
			};
		}
		if (!page.trialPointer) {
			page.trialPointer = true;
			for (const type of ["mousedown", "mouseup", "click", "touchstart", "touchend"]) {
				document.addEventListener(
					type,
					(event) => page.trialLog.push(`${type} on ${(event.target as Element).className}`),
					true,
				);
			}
		}
	}, way);

const readLog = (): Promise<string[]> =>
	browser.execute(() => {
		const page = window as unknown as Trial;
		const log = page.trialLog;
		page.trialLog = [];
		return log;
	});

const look = async (): Promise<string> =>
	`${(await readWriting()).split("\n").slice(2).join("/")} :: ${(await readDrawing()).slice(1).join("/")}`;

story("A trial of clicks", () => {
	it("says what a click does", async function () {
		this.timeout(240_000);
		await closeWelcome();
		await addCallouts(ownCallout("quiet", "Library Voice"));
		const phone = await isPhone();
		let note = 0;
		for (const [markdown, index] of CASES) {
			const ways = markdown.startsWith("see") || markdown.includes("] [") ? [0] : [0, 1, 2, 3];
			for (const way of ways) {
				note++;
				await openNote(`Trial ${note}.md`, `Top\n\n${markdown}\n`, "live preview");
				const pill = $(".cm-content").$$(".cs-inline-callout")[index]!;
				await pill.waitForDisplayed();
				await listen(way);
				const said: string[] = [];
				if (phone) await press(pill);
				else {
					await pill.waitForStable();
					await browser.action("pointer").move({ origin: pill }).down().perform(true);
					said.push(`down ${await look()}`);
					await browser.action("pointer").up().perform();
				}
				said.push(`up ${await look()}`);
				await browser.pause(1000);
				said.push(`later ${await look()}`);
				console.log(`TRIAL ${markdown} pill ${index} way ${way}\n  ${[...said, ...(await readLog())].join("\n  ")}`);
			}
		}
	});
});
