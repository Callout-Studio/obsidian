/** A trial: who moves the cursor after a click on a pill. */
import { $, browser } from "@wdio/globals";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readWriting } from "../support/notes";
import { isPhone, press, story } from "../support/story";

/** What to write, which pill to press, and the ways to try. */
const CASES: [string, number, number[]][] = [
	["[!quiet][!quiet][!quiet]", 1, [0, 4, 5, 6]],
	["[!quiet][!quiet]", 1, [0, 4, 5, 6]],
	["[!quiet][!quiet]{two} x", 1, [0, 4]],
	["see [!quiet] here", 0, [0]],
];

interface Trial {
	trialWay: number;
	trialLog: string[];
}

/** Keep every change of the editor and every event of the mouse, with the time and who made it. */
const listen = (way: number): Promise<void> =>
	browser.executeObsidian(({ app, obsidian }, chosen) => {
		const page = window as unknown as Trial;
		page.trialWay = chosen;
		const log: string[] = (page.trialLog = []);
		const view = (app.workspace.activeEditor!.editor as unknown as { cm: unknown }).cm as {
			dispatch: (...specs: unknown[]) => void;
			plugin: (plugin: unknown) => { mousedown: boolean } | null;
			contentDOM: HTMLElement;
			state: { selection: { main: { anchor: number; head: number } } };
		};
		const held = (): string => (view.plugin(obsidian.livePreviewState)?.mousedown ? "held" : "free");
		const pills = (): number => view.contentDOM.querySelectorAll(".cs-inline-callout").length;
		const write = (words: string): void => {
			log.push(`${Math.round(performance.now())} ${held()} ${pills()} ${words}`);
		};
		const dispatch = view.dispatch;
		view.dispatch = (...specs) => {
			const before = view.state.selection.main.head;
			dispatch(...specs);
			const asked = (specs as Record<string, unknown>[]).map((spec) => {
				const { anchor, main } = (spec.selection ?? {}) as { anchor?: number; main?: { head: number } };
				return `${Object.keys(spec).join("+")} to ${anchor ?? main?.head} ${String(spec.userEvent)}`;
			});
			const frames = (new Error().stack ?? "").split("\n").slice(2, 6);
			write(
				`${before} => ${view.state.selection.main.head} (${asked.join("; ")}) ${frames
					.map((frame) => frame.trim())
					.join(" < ")}`,
			);
		};
		for (const type of ["mousedown", "mouseup"]) {
			for (const capture of [true, false]) {
				document.addEventListener(
					type,
					(event) => {
						if (page.trialLog !== log) return;
						write(`${type} ${capture ? "down" : "bubbled"} on ${(event.target as Element).className}`);
					},
					{ capture },
				);
			}
		}
	}, way);

const readLog = (): Promise<string[]> =>
	browser.execute(() => {
		const page = window as unknown as Trial;
		page.trialWay = -1;
		return page.trialLog;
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
		for (const [markdown, index, ways] of CASES) {
			for (const way of ways) {
				for (const slow of phone ? [false] : [false, true]) {
					note++;
					await openNote(`Trial ${note}.md`, `Top\n\n${markdown}\n`, "live preview");
					const pill = $(".cm-content").$$(".cs-inline-callout")[index]!;
					await pill.waitForDisplayed();
					await listen(way);
					if (slow) {
						await pill.waitForStable();
						await browser.action("pointer").move({ origin: pill }).down().pause(400).up().perform(true);
					} else await press(pill);
					const said = [`at once ${await look()}`];
					await browser.pause(1000);
					said.push(`later ${await look()}`);
					console.log(
						`TRIAL ${markdown} way ${way}${slow ? " slow" : ""}\n  ${[...said, ...(await readLog())].join("\n  ")}\nEND`,
					);
				}
			}
		}
	});
});
