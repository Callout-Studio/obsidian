/**
 * scripts/run-stories.mjs — `npm run test:obsidian`: the stories in e2e/, in Docker.
 *
 * The same Ubuntu and Node as on GitHub, and nothing opens on the computer's own screen. Each of
 * the four (the oldest and the newest Obsidian, as a computer and as a phone) gets a container,
 * and so a screen and a keyboard, of its own. They run together.
 *
 * What is written after `--` goes to WebdriverIO:
 * `npm run test:obsidian -- --spec stories/icons.e2e.ts`.
 * `npm run test:obsidian:here` runs them on this computer's screen, without Docker.
 */
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCREENS = path.join(root, "e2e/.screens");
/** The name of the image, and of the volume that keeps the downloaded Obsidian. */
const NAME = "callout-studio-stories";
/** Obsidian, its WebDriver and WebdriverIO take about 1 GB. */
const MEMORY_FOR_ONE = 1.5e9;

const words = (value, otherwise) => (value?.trim() || otherwise).split(/\s+/);
const runs = words(process.env.OBSIDIAN_VERSIONS, "earliest/earliest latest/latest").flatMap((version) =>
	words(process.env.OBSIDIAN_DEVICES, "computer phone").map((device) => {
		const name = `${version} ${device}`;
		const folder = name.replaceAll(/[^\w.]+/g, "-");
		return { version, device, name, folder, container: `${NAME}-${process.pid}-${folder}` };
	}),
);

const docker = spawnSync("docker", ["info", "--format", "{{.MemTotal}}"], { encoding: "utf8" });
if (docker.status !== 0) {
	console.error("The stories run in Docker. Start Docker and try again, or run them on this computer's");
	console.error("screen, without touching it meanwhile: npm run test:obsidian:here");
	process.exit(1);
}
const together = Math.max(1, Math.floor(Number(docker.stdout) / MEMORY_FOR_ONE));

console.log("Preparing Docker. The first time takes a few minutes.");
const build = spawnSync("docker", ["build", "--quiet", "--tag", NAME, "--file", "e2e/docker/Dockerfile", "."], {
	cwd: root,
	encoding: "utf8",
	stdio: ["ignore", "pipe", "inherit"],
});
if (build.status !== 0) process.exit(1);
/** Not the name: another run may give that to a newer image before all of these have started. */
const image = build.stdout.trim();

// Docker does not stop a container by itself when the command that started it ends.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
	process.on(signal, () => {
		spawnSync("docker", ["rm", "--force", ...runs.map(({ container }) => container)], { stdio: "ignore" });
		process.exit(1);
	});
}

/** Runs one of them, with its name before every line. The answer is whether all its stories passed. */
function run({ version, device, name, folder, container }) {
	const screens = path.join(SCREENS, folder);
	mkdirSync(screens, { recursive: true });
	chmodSync(screens, 0o777); // the user inside the container is another one
	const stories = spawn("docker", [
		...["run", "--rm", "--init", "--name", container, "--shm-size=1g", "--security-opt", "seccomp=unconfined"],
		...["--volume", `${screens}:/screens`, "--volume", `${NAME}:/home/runner/.cache/callout-studio-obsidian`],
		...["--env", `OBSIDIAN_VERSIONS=${version}`, "--env", `OBSIDIAN_DEVICES=${device}`],
		...[image, ...process.argv.slice(2)],
	]);
	for (const stream of [stories.stdout, stories.stderr]) {
		createInterface({ input: stream }).on("line", (line) => console.log(`[${name}] ${line}`));
	}
	return new Promise((done) => stories.on("close", (code) => done(code === 0)));
}

rmSync(SCREENS, { recursive: true, force: true });
const waiting = [...runs];
const failed = [];
await Promise.all(
	Array.from({ length: together }, async () => {
		for (let next = waiting.shift(); next; next = waiting.shift()) {
			if (!(await run(next))) failed.push(next.name);
		}
	}),
);

console.log(failed.length ? `\nFailed: ${failed.join(", ")}. Pictures: e2e/.screens/` : "\nAll the stories passed.");
process.exitCode = failed.length ? 1 : 0;
