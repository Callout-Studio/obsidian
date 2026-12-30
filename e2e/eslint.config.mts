/**
 * e2e/eslint.config.mts — the lint of the stories. They have a config of their own
 * because they are checked with the packages of e2e/package.json, which the plugin's
 * own build and lint do without.
 *
 * What it is here for most: a WebdriverIO call without `await` does nothing at the
 * moment it stands in, and nothing else says so.
 */
import { fileURLToPath } from "node:url";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: [".cache", ".plugin", "vault"] },
	...tseslint.configs.recommendedTypeChecked,
	{
		languageOptions: {
			parserOptions: { projectService: true, tsconfigRootDir: fileURLToPath(new URL(".", import.meta.url)) },
		},
	},
);
