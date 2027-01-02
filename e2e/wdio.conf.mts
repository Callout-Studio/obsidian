/**
 * e2e/wdio.conf.mts — the stories in e2e/stories/, run in the real Obsidian.
 * `npm run test:obsidian` starts them in Docker (scripts/run-stories.mjs), and
 * `npm run test:obsidian:here` on this computer's own screen.
 *
 * wdio-obsidian-service downloads Obsidian into ~/.cache/callout-studio-obsidian/ and opens a copy of
 * e2e/vault/ in a profile of its own, so nothing here touches an Obsidian that is
 * installed on the computer.
 *
 * Every story runs four times: in the lowest Obsidian the plugin supports
 * (`minAppVersion` in manifest.json) and in the newest one, each as a computer
 * and as a phone. To choose others:
 * `OBSIDIAN_VERSIONS="1.15.1/latest" OBSIDIAN_DEVICES="phone" npm run test:obsidian`.
 *
 * One Obsidian runs at a time on a screen. Two take the keyboard focus from each
 * other, which closes an open list or menu in the middle of a story.
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { env } from "node:process";
import { browser } from "@wdio/globals";
import { parseObsidianVersions } from "wdio-obsidian-service";
import { inE2e, STAGED_PLUGIN, stagePlugin } from "./support/stagePlugin";

/** Outside the repository: two versions are over 1 GB, and the repository can be a plugin folder in a synced vault. */
const cacheDir = path.join(homedir(), ".cache", "callout-studio-obsidian");
const SCREENS = inE2e(".screens");

/** Each is "app/installer": the part Obsidian updates by itself, and the program it was installed with. */
const versions = await parseObsidianVersions(env.OBSIDIAN_VERSIONS || "earliest/earliest latest/latest", {
	cacheDir,
});

const devices = (env.OBSIDIAN_DEVICES || "computer phone").split(" ");

/** A phone's screen, which Obsidian draws its phone interface for. */
const PHONE = { width: 390, height: 844 };

function obsidian([appVersion, installerVersion]: [string, string], phone: boolean): WebdriverIO.Capabilities {
	const chrome = {
		// What story() reads the console with; WebdriverIO's typings leave it out.
		"goog:loggingPrefs": { browser: "ALL" },
		"goog:chromeOptions": {
			// On a Mac as in Linux: a window behind another one is drawn, and on a computer a line is a
			// whole pixel. A phone is as sharp as the screen it is shown on.
			args: ["--disable-backgrounding-occluded-windows", ...(phone ? [] : ["--force-device-scale-factor=1"])],
			...(phone && { mobileEmulation: { deviceMetrics: PHONE } }),
		},
	};
	return {
		browserName: "obsidian",
		"wdio:obsidianOptions": {
			appVersion,
			installerVersion,
			emulateMobile: phone,
			plugins: [STAGED_PLUGIN],
			vault: inE2e("vault"),
		},
		...chrome,
	};
}

export const config: WebdriverIO.Config = {
	runner: "local",
	framework: "mocha",
	specs: [inE2e("stories/trialClick.e2e.ts")],
	maxInstances: 1,
	// Obsidian or its WebDriver sometimes dies or hangs in the middle of a story. The story then
	// starts over once, in a new Obsidian; a fault of the plugin fails there again.
	specFileRetries: 0,
	capabilities: devices.flatMap((device) => versions.map((version) => obsidian(version, device === "phone"))),
	services: ["obsidian"],
	reporters: ["obsidian"],
	cacheDir,
	mochaOpts: { ui: "bdd", timeout: 60_000 },
	waitforInterval: 50,
	waitforTimeout: 10_000,
	logLevel: "warn",
	// An element that was drawn again is "stale", and WebdriverIO then finds the new one. But once
	// the browser has cleared the old one from memory, the oldest Obsidian's WebDriver answers
	// "no such element", and WebdriverIO takes that for success: it goes on without having pressed.
	transformResponse: (response) => {
		const answer = (response.body as { value?: { error?: string; message?: string } } | undefined)?.value;
		if (answer?.error === "no such element" && answer.message?.includes("No node with given id")) {
			answer.error = "stale element reference";
		}
		return response;
	},
	onPrepare: () => {
		stagePlugin();
		rmSync(SCREENS, { recursive: true, force: true });
	},
	/** What was on screen when a step failed. The stories themselves never compare pictures. */
	afterTest: async (test, _context, { passed }) => {
		if (passed) return;
		mkdirSync(SCREENS, { recursive: true });
		const name = `${test.parent}, ${test.title}, ${browser.getObsidianVersion()}`.replace(/[^\w.,-]+/g, " ");
		// The same step can fail again: when its story starts over, or on the other device.
		const earlier = readdirSync(SCREENS).filter((file) => file.startsWith(name)).length;
		await browser.saveScreenshot(path.join(SCREENS, `${name}${earlier ? ` (${earlier + 1})` : ""}.png`));
	},
};
