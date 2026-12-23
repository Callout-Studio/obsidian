/**
 * tests/support/importGraph.ts — which file in `src/` imports which.
 *
 * Only imports that exist when the plugin runs: one that brings types alone is
 * gone after the build, and cannot make a file wait for another.
 */
import { posix } from "node:path";
import type { SourceFile } from "./sourceScan";

const IMPORT_RE = /^(?:import|export)\s+(?!type\b)(?:([^;"']*?)\s+from\s+)?["'](\.[^"']*)["']/gm;

/** Whether everything between the braces is a type, and nothing stands outside them. */
function onlyTypes(clause: string | undefined): boolean {
	const names = /^\{([^}]*)\}$/.exec(clause?.trim() ?? "")?.[1];
	return names !== undefined && names.split(",").every((name) => !name.trim() || /^type\s/.test(name.trim()));
}

export function importGraph(files: readonly Pick<SourceFile, "path" | "text">[]): Map<string, string[]> {
	const paths = new Set(files.map((file) => file.path));
	return new Map(
		files.map((file) => {
			const imports = [...file.text.matchAll(IMPORT_RE)].flatMap(([, clause, specifier]) => {
				if (onlyTypes(clause)) return [];
				const target = posix.join(posix.dirname(file.path), specifier!);
				return [`${target}.ts`, `${target}/index.ts`, target].filter((path) => paths.has(path)).slice(0, 1);
			});
			return [file.path, imports];
		}),
	);
}

/** Every import that closes a circle, as the files on that circle in order. */
export function importCycles(graph: ReadonlyMap<string, readonly string[]>): string[][] {
	const cycles: string[][] = [];
	const done = new Set<string>();
	const path: string[] = [];
	const visit = (file: string): void => {
		if (done.has(file)) return;
		const at = path.indexOf(file);
		if (at >= 0) {
			cycles.push([...path.slice(at), file]);
			return;
		}
		path.push(file);
		for (const next of graph.get(file) ?? []) visit(next);
		path.pop();
		done.add(file);
	};
	for (const file of graph.keys()) visit(file);
	return cycles;
}
