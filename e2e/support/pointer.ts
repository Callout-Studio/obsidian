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

/** Press at `from`, move to `to` in `duration` milliseconds, and let go. */
export async function drag(from: Point, to: Point, duration = 200): Promise<void> {
	await browser
		.action("pointer", { parameters: { pointerType: (await isPhone()) ? "touch" : "mouse" } })
		.move(from)
		.down()
		.move({ ...to, duration })
		.pause(50)
		.up()
		.perform();
}
