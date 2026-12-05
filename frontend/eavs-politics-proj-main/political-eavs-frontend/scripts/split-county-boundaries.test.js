import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { splitCountyBoundaries } from "./split-county-boundaries.js";

// The splitter skips only when every state file is present, so the fixtures carry one feature
// for each of the 52 state codes in the data.
const STATES = [
	"01", "02", "04", "05", "06", "08", "09", "10", "11", "12", "13", "15", "16", "17", "18", "19",
	"20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35",
	"36", "37", "38", "39", "40", "41", "42", "44", "45", "46", "47", "48", "49", "50", "51", "53",
	"54", "55", "56", "72",
];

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

function fixture() {
	return STATES.map((state) => county(`${state}001`, state));
}

async function stateFiles(root) {
	const entries = await readdir(path.join(root, "public/county"));
	return entries.filter((file) => file.endsWith(".json")).sort();
}

test("writes one file per state with only that state's counties", async () => {
	const root = await project([...fixture(), county("40003", "40"), county("06003", "06")]);

	await splitCountyBoundaries(root);

	assert.equal((await stateFiles(root)).length, STATES.length);
	const oklahoma = JSON.parse(await readFile(path.join(root, "public/county/40.json"), "utf8"));
	assert.equal(oklahoma.features.length, 2);
	const california = JSON.parse(await readFile(path.join(root, "public/county/06.json"), "utf8"));
	assert.equal(california.features.length, 2);
	assert.equal(california.features[0].properties.STATEFP, "06");
});

test("skips while the outputs and the source are unchanged", async () => {
	const root = await project(fixture());
	const source = path.join(root, "src/data/county-boundaries.json");

	await splitCountyBoundaries(root);
	await writeFile(path.join(root, "public/county/40.json"), "stale");
	await splitCountyBoundaries(root);
	assert.equal(await readFile(path.join(root, "public/county/40.json"), "utf8"), "stale");

	const sourceInfo = await stat(source);
	await utimes(source, sourceInfo.atime, new Date(sourceInfo.mtimeMs + 1000));
	await splitCountyBoundaries(root);
	const oklahoma = JSON.parse(await readFile(path.join(root, "public/county/40.json"), "utf8"));
	assert.equal(oklahoma.features.length, 1);
});

test("rebuilds when the outputs were deleted though the source is unchanged", async () => {
	const root = await project(fixture());

	await splitCountyBoundaries(root);
	await rm(path.join(root, "public/county"), { recursive: true, force: true });
	await splitCountyBoundaries(root);

	assert.equal((await stateFiles(root)).length, STATES.length);
});

test("drops a feature whose state code is not two digits", async () => {
	const root = await project([county("40001", "40"), county("00001", ""), county("60001", "6")]);

	await splitCountyBoundaries(root);

	assert.deepEqual(await stateFiles(root), ["40.json"]);
});
