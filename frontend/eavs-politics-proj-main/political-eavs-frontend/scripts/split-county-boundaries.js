// The county boundaries are one 2.5 MB file, but a state page only draws its own counties. Emit one
// file per state so a state page fetches about a tenth of the national layer. The generated files
// are not committed: the Vite plugin in vite.config.js calls this for both `vite` and `vite build`,
// and the mtime stamp skips the work while the source is unchanged.
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export async function splitCountyBoundaries(projectRoot) {
	const source = path.join(projectRoot, "src/data/county-boundaries.json");
	const outDir = path.join(projectRoot, "public/county");
	const stampFile = path.join(outDir, ".source-mtime");

	const sourceInfo = await stat(source);
	const stamp = Number((await readFile(stampFile, "utf8").catch(() => "")).trim());
	if (stamp === sourceInfo.mtimeMs) return;

	const collection = JSON.parse(await readFile(source, "utf8"));
	const byState = new Map();
	for (const feature of collection.features) {
		const state = String(feature.properties?.STATEFP ?? "").padStart(2, "0");
		if (!/^\d{2}$/.test(state)) continue;
		if (!byState.has(state)) byState.set(state, []);
		byState.get(state).push(feature);
	}

	await mkdir(outDir, { recursive: true });
	await Promise.all(
		[...byState].map(([state, features]) =>
			writeFile(path.join(outDir, `${state}.json`), JSON.stringify({ type: "FeatureCollection", features })),
		),
	);
	for (const file of await readdir(outDir)) {
		if (file.endsWith(".json") && !byState.has(file.slice(0, -".json".length))) {
			await rm(path.join(outDir, file));
		}
	}
	await writeFile(stampFile, String(sourceInfo.mtimeMs));
}
