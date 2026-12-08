/**
 * tests/support/device.ts — run a test as a computer, a phone, a tablet, or an
 * iPad in a narrow window.
 *
 * A device is two answers, and `webPanel/setupHere.ts` reads both. Obsidian
 * says how it lays the window out (`Platform.isPhone` / `isTablet`, from the
 * window's size), and the browser says how big the device's screen is
 * (`window.screen`, which a narrow window does not change). The narrow tablet
 * is the one where the two disagree: an iPad in Split View or Slide Over, laid
 * out as a phone, on a tablet's screen.
 *
 * `setDevice` changes both and returns what puts them back. Suites without a
 * fake DOM have no `window`, so one is made to hold the screen and taken away
 * again. A test that switches devices midway calls `setDevice` again and keeps
 * the first call's restore: each call remembers what was there before it.
 */
import { Platform } from "obsidian";

export type Device = "computer" | "phone" | "tablet" | "narrowTablet";

interface ScreenSize {
	width: number;
	height: number;
}

/** A 14-inch MacBook, an iPhone 15 and an 11-inch iPad, in CSS pixels. */
const SCREENS = {
	computer: { width: 1512, height: 982 },
	phone: { width: 393, height: 852 },
	tablet: { width: 820, height: 1180 },
} satisfies Record<string, ScreenSize>;

const DEVICES: Record<Device, { isPhone: boolean; isTablet: boolean; screen: ScreenSize }> = {
	computer: { isPhone: false, isTablet: false, screen: SCREENS.computer },
	phone: { isPhone: true, isTablet: false, screen: SCREENS.phone },
	tablet: { isPhone: false, isTablet: true, screen: SCREENS.tablet },
	narrowTablet: { isPhone: true, isTablet: false, screen: SCREENS.tablet },
};

/** Makes this the device the code under test runs on; call the result to undo it. */
export function setDevice(device: Device): () => void {
	const { isPhone, isTablet, screen } = DEVICES[device];
	const g = globalThis as { window?: { screen?: ScreenSize } };
	const madeWindow = g.window === undefined;
	const win = g.window ?? {};
	const hadScreen = Object.prototype.hasOwnProperty.call(win, "screen");
	const was = {
		platform: {
			isPhone: Platform.isPhone,
			isTablet: Platform.isTablet,
			isMobile: Platform.isMobile,
			isDesktop: Platform.isDesktop,
		},
		screen: win.screen,
	};

	const mobile = device !== "computer";
	Object.assign(Platform, { isPhone, isTablet, isMobile: mobile, isDesktop: !mobile });
	win.screen = screen;
	g.window = win;

	return () => {
		Object.assign(Platform, was.platform);
		if (hadScreen) win.screen = was.screen;
		else delete win.screen;
		if (madeWindow) delete g.window;
	};
}
