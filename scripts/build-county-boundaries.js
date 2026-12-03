// Regenerates the county geometry the state map draws.
//
// The map needs every county, not just the four states the original extract
// carried, so this rebuilds src/data/county-boundaries.json from the
// Census-derived county boundaries published with the Plotly datasets and adds
// the property names the map code reads: STATEFP, GEOID and NAME.
//
//   node scripts/build-county-boundaries.js [url or path]
//
// Coordinates are rounded to four decimals (about 11 m), which halves the file
// without a visible difference at the zoom levels the map uses.

const fs = require("fs");
const path = require("path");

const SOURCE =
	process.argv[2] ||
	"https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json";
const OUT = path.join(
	__dirname,
	"..",
	"frontend",
	"eavs-politics-proj-main",
	"political-eavs-frontend",
	"src",
	"data",
	"county-boundaries.json"
);
const DECIMALS = 4;
const SCALE = Math.pow(10, DECIMALS);

function roundCoordinates(node) {
	if (typeof node[0] === "number") {
		return [Math.round(node[0] * SCALE) / SCALE, Math.round(node[1] * SCALE) / SCALE];
	}
	return node.map(roundCoordinates);
}

async function load(source) {
	if (/^https?:/.test(source)) {
		const response = await fetch(source);
		if (!response.ok) throw new Error(source + " -> HTTP " + response.status);
		return response.json();
	}
	return JSON.parse(fs.readFileSync(source, "utf8"));
}

async function main() {
	const raw = await load(SOURCE);
	if (!Array.isArray(raw.features)) throw new Error("source is not a FeatureCollection");

	const features = raw.features
		.map(function (feature) {
			const props = feature.properties || {};
			const geoid = String(feature.id || props.GEO_ID || "").slice(-5);
			const statefp = props.STATE || geoid.slice(0, 2);
			const countyfp = props.COUNTY || geoid.slice(2);
			const name = props.NAME || "";
			const lsad = props.LSAD || "County";
			return {
				type: "Feature",
				id: geoid,
				properties: {
					GEOID: geoid,
					STATEFP: statefp,
					COUNTYFP: countyfp,
					NAME: name,
					NAMELSAD: lsad && !/ County$/.test(name) ? name + " " + lsad : name,
				},
				geometry: {
					type: feature.geometry.type,
					coordinates: roundCoordinates(feature.geometry.coordinates),
				},
			};
		})
		.filter(function (feature) {
			return /^\d{5}$/.test(feature.properties.GEOID);
		})
		.sort(function (a, b) {
			return a.properties.GEOID.localeCompare(b.properties.GEOID);
		});

	fs.writeFileSync(OUT, JSON.stringify({ type: "FeatureCollection", features: features }));
	const states = new Set(features.map(function (f) { return f.properties.STATEFP; }));
	console.log("source: " + SOURCE);
	console.log("counties: " + features.length + " across " + states.size + " states");
	console.log("written: " + OUT + " (" + (fs.statSync(OUT).size / 1048576).toFixed(2) + " MB)");
}

main().catch(function (error) {
	console.error(error.message);
	process.exit(1);
});
