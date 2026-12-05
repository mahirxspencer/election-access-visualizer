import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { splitCountyBoundaries } from "./split-county-boundaries.js";

function county(geoid, statefp) {
	return {
		type: "Feature",
		properties: { GEOID: geoid, STATEFP: statefp, COUNTYFP: geoid.slice(2), NAME: geoid },
		geometry: { type: "Polygon", coordinates: [] },
	};
}

async function project(features) {
	const root = await mkdtemp(path.join(tmpdir(), "county-boundaries-"));
	await mkdir(path.join(root, "src/data"), { recursive: true });
	await writeFile(
		path.join(root, "src/data/county-boundaries.json"),
		JSON.stringify({ type: "FeatureCollection", features }),
	);
	return root;
}

test("writes one file per state with only that state's counties", async () => {
	const root = await project([county("40001", "40"), county("40003", "40"), county("06001", "06")]);

	await splitCountyBoundaries(root);

	const files = (await readdir(path.join(root, "public/county"))).filter((f) => f.endsWith(".json")).sort();
	assert.deepEqual(files, ["06.json", "40.json"]);
	const oklahoma = JSON.parse(await readFile(path.join(root, "public/county/40.json"), "utf8"));
	assert.equal(oklahoma.features.length, 2);
	assert.equal(oklahoma.features[0].properties.STATEFP, "40");
	const california = JSON.parse(await readFile(path.join(root, "public/county/06.json"), "utf8"));
	assert.equal(california.features.length, 1);
});

test("skips the work while the source is unchanged and reruns when it changes", async () => {
	const root = await project([county("40001", "40")]);
	const source = path.join(root, "src/data/county-boundaries.json");

	await splitCountyBoundaries(root);
	const first = await readFile(path.join(root, "public/county/40.json"), "utf8");

	await splitCountyBoundaries(root);
	assert.equal(await readFile(path.join(root, "public/county/40.json"), "utf8"), first);

	await writeFile(source, JSON.stringify({ type: "FeatureCollection", features: [county("40001", "40"), county("40003", "40")] }));
	const sourceInfo = await stat(source);
	await utimes(source, sourceInfo.atime, new Date(sourceInfo.mtimeMs + 1000));
	await splitCountyBoundaries(root);
	const updated = JSON.parse(await readFile(path.join(root, "public/county/40.json"), "utf8"));
	assert.equal(updated.features.length, 2);
});
