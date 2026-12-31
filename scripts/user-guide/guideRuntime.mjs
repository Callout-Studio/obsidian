/**
 * scripts/user-guide/guideRuntime.mjs — the esbuild options that bundle a
 * scene against the guide's offline Obsidian.
 *
 * Who calls it. The scripts that render the user guide's and the store's
 * pictures (render-*.mjs), and the website artwork's
 * (assets/website/generator/render.mjs).
 *
 * The main idea. Every `import … from "obsidian"` becomes
 * scripts/user-guide/obsidian-runtime.ts, which draws Obsidian's real DOM.
 *
 * It also installs scripts/lib/webAssets.mjs, as the plugin's own build and
 * the test runner do: any bundle that reaches the Export chooser imports
 * `virtual:callout-studio-web-assets`, and nothing else can resolve it.
 */
import path from "node:path";
import { webAssetsPlugin } from "../lib/webAssets.mjs";

export function guideRuntimeOptions(root) {
	return {
		alias: { obsidian: path.join(root, "scripts/user-guide/obsidian-runtime.ts") },
		plugins: [webAssetsPlugin(root)],
	};
}
