/**
 * e2e/support/pointer.ts — dragging, with the mouse on a computer and a finger on a phone.
 */
import { browser } from "@wdio/globals";
import { isPhone } from "./story";

/** A place in the window. */
export interface Point {
	x: number;
	y: number;
}

/** Press at `from`, move to `to` in `duration` milliseconds, do what is to be done `held` there, and let go. */
export async function drag(from: Point, to: Point, duration = 200, held?: () => Promise<void>): Promise<void> {
	const parameters = { pointerType: (await isPhone()) ? ("touch" as const) : ("mouse" as const) };
	await browser
		.action("pointer", { parameters })
		.move(from)
		.down()
		.move({ ...to, duration })
		.pause(50)
		.perform(true);
	await held?.();
	await browser.action("pointer", { parameters }).up().perform();
}
