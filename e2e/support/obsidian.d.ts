/** What the stories know about the running Obsidian beyond its public typings. */
import type CalloutStudioPlugin from "../../src/main";

declare module "wdio-obsidian-service" {
	interface InstalledPlugins {
		calloutStudio: CalloutStudioPlugin;
	}
}
