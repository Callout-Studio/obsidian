/**
 * scripts/user-guide/obsidian-api.ts — the part of Obsidian's API that a scene
 * needs besides the controls: the classes that the plugin's views, pages and
 * suggestion lists extend, and a few small functions.
 *
 * Who uses it. obsidian-runtime.ts, which every scene gets as `obsidian`. It
 * passes on all of this together with the controls it draws.
 *
 * The main idea. A picture is drawn once, and nobody presses a key in it. So a
 * class here has the elements and the methods that the plugin asks for, and does
 * no more than that. When a scene starts to use a name that is missing here, its
 * script stops: esbuild says "No matching export".
 */
import { StateField } from "@codemirror/state";

/** A computer that is not a Mac. A scene about a Mac changes it while it draws. */
export const Platform = {
	isMobile: false,
	isDesktop: true,
	isDesktopApp: true,
	isPhone: false,
	isTablet: false,
	isMacOS: false,
};

export function getLanguage(): string { return "en"; }
export function normalizePath(path: string): string { return path; }
/** An icon's markup. The plugin draws every icon in a picture with `setIcon`, so it gets none here. */
export function getIcon(): null { return null; }
export function requestUrl(): Promise<never> { return Promise.reject(new Error("A picture is drawn without the network")); }

/** A heading as Obsidian compares it: signs count as spaces. */
export function stripHeading(heading: string): string {
	return heading.replace(/[!"#$%&()*+,.:;<=>?@^`{|}~/[\]\\\r\n]/g, " ").replace(/\s+/g, " ").trim();
}
/** A heading as Obsidian writes it in a link: only the signs that would break the link go. */
export function stripHeadingForLink(heading: string): string {
	return heading.replace(/([:#|^\\\r\n]|%%|\[\[|\]\])/g, " ").replace(/\s+/g, " ").trim();
}

export class TFile {}
export class MarkdownView {}

/** The note that an editor shows. A scene's editor has none. */
export const editorInfoField = StateField.define<null>({ create: () => null, update: (value) => value });

/** Where a dialog or a suggestion list registers its keys. */
export class Scope {
	register(): object { return {}; }
	unregister(): void {}
}

/** Something that takes its listeners away when it ends. */
export class Component {
	private readonly cleanups: Array<() => void> = [];
	load(): void {}
	unload(): void { for (const cleanup of this.cleanups.splice(0)) cleanup(); }
	register(cleanup: () => void): void { this.cleanups.push(cleanup); }
	/** For events of the vault and the workspace. A scene's vault and workspace send none. */
	registerEvent(): void {}
	registerDomEvent(el: EventTarget, name: string, listener: EventListener, options?: boolean | AddEventListenerOptions): void {
		el.addEventListener(name, listener, options);
		this.register(() => el.removeEventListener(name, listener, options));
	}
}

/** A view in a tab or a sidebar. */
export class ItemView extends Component {
	readonly app: unknown;
	readonly containerEl = createDiv({ cls: "workspace-leaf-content" });
	readonly contentEl = this.containerEl.createDiv({ cls: "view-content" });
	constructor(readonly leaf: { app: unknown }) { super(); this.app = leaf.app; }
}

/** A list of suggestions in the editor. The scene sets `context` and draws the rows. */
export class EditorSuggest {
	context: unknown = null;
	limit = 100;
	readonly scope = new Scope();
	constructor(readonly app: unknown) {}
	close(): void {}
}

/** A sub-page of the settings: its title bar, and under it what the page draws. */
export class SettingPage {
	title = "";
	readonly rootEl = createDiv({ cls: "setting-page vertical-tab-content" });
	readonly titlebarEl = this.rootEl.createDiv({ cls: "setting-page-titlebar" });
	readonly containerEl = this.rootEl.createDiv({ cls: "setting-page-content" });
	display(): void {}
	hide(): void {}
}
