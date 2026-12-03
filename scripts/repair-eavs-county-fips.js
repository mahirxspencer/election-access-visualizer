// Rebuilds EAVS.county_fips for rows whose stored code belongs to another state.
//
// The EAVS extract this database was restored from resolved county codes by
// matching jurisdiction names against the national county list without regard to
// state, so roughly half the rows carry a same-titled county from elsewhere:
// ANDERSON COUNTY in South Carolina is stored as 48001 (Anderson County, Texas),
// BERKELEY as 54003 (Berkeley, West Virginia). A row is trustworthy only when the
// first two digits of county_fips equal state_fips.
//
// Two Census references are needed, both public domain (data.census.gov):
//
//   mkdir -p scripts/data
//   curl -o scripts/data/national_county2020.txt \
//     https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt
//   curl -o scripts/data/gaz_cousubs.zip \
//     https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_Gaz_cousubs_national.zip
//   unzip -o scripts/data/gaz_cousubs.zip 2023_Gaz_cousubs_national.txt -d scripts/data
//
// Resolution, most reliable first, and never by guessing:
//   1. a segment of the jurisdiction name that says COUNTY/PARISH/BOROUGH is
//      matched inside the row's own state ("CITY OF ALMA - BUFFALO COUNTY")
//   2. otherwise the municipality is looked up in the Census county-subdivision
//      gazetteer, which states which county each town or city sits in
//      ("FRANKLIN" -> Franklin town -> Hancock County, not Franklin County)
// A bare name is never matched against county names, because that is exactly the
// collision being repaired.
//
// Dry run (default, read-only):
//   mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-county-fips.js
//
// Apply:
//   APPLY=true mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-county-fips.js

const APPLY = String(process.env.APPLY || "").toLowerCase() === "true";
const COUNTY_REF = process.env.COUNTY_REF || "scripts/data/national_county2020.txt";
// The 2023 gazetteer reports Connecticut's planning regions, which are not
// counties, so the 2020 edition is read as well for the towns it can place.
const TOWN_REFS = (
	process.env.TOWN_REFS ||
	"scripts/data/2023_Gaz_cousubs_national.txt,scripts/data/2020_Gaz_cousubs_national.txt"
).split(",").map(function (p) { return p.trim(); }).filter(Boolean);

const fs = require("fs");

const STATE_FIPS = {
	AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09",
	DE: "10", DC: "11", FL: "12", GA: "13", HI: "15", ID: "16", IL: "17",
	IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23", MD: "24",
	MA: "25", MI: "26", MN: "27", MS: "28", MO: "29", MT: "30", NE: "31",
	NV: "32", NH: "33", NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38",
	OH: "39", OK: "40", OR: "41", PA: "42", RI: "44", SC: "45", SD: "46",
	TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53", WV: "54",
	WI: "55", WY: "56", AS: "60", GU: "66", MP: "69", PR: "72", VI: "78",
};

const LEADING_TYPE = /^(CITY|TOWN|VILLAGE|TOWNSHIP|BOROUGH|MUNICIPALITY|PARISH|PLANTATION) OF /;
const TRAILING_TYPE = / (COUNTY|CITY|TOWN|VILLAGE|TOWNSHIP|BOROUGH|PARISH|MUNICIPALITY|DISTRICT|PLANTATION|GORE|GRANT|LOCATION|PURCHASE|RESERVATION|CCD|UT)$/;

function normalize(raw) {
	return String(raw || "")
		.toUpperCase()
		.replace(/[^A-Z0-9 ]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function stripTypeTokens(raw) {
	let name = normalize(raw).replace(LEADING_TYPE, "");
	for (let i = 0; i < 3; i++) name = name.replace(TRAILING_TYPE, "");
	return name;
}

function remember(ref, key, value) {
	if (Object.prototype.hasOwnProperty.call(ref, key)) {
		if (ref[key] !== value) ref[key] = null; // ambiguous: two places, one name
	} else {
		ref[key] = value;
	}
}

// Counties spelled inconsistently between sources: "LA SALLE COUNTY" in EAVS is
// "LaSalle County" in the Census file.
function rememberSpaceless(ref, abbr, name, geoid) {
	const packed = name.replace(/ /g, "");
	if (packed === name) return;
	remember(ref, abbr + "|" + packed, geoid);
}

// state + bare county name -> five digit GEOID; null when a state has two counties
// of that name (Baltimore and Baltimore city). "counties" holds only the entries
// that are really counties, so an explicit "... COUNTY" segment is not confused by
// an independent city of the same name (Franklin County and Franklin city, VA).
function loadCountyReference(path) {
	const ref = {};
	const counties = {};
	const known = {};
	let rows = 0;

	fs.readFileSync(path, "utf8").split(/\r?\n/).forEach(function (line) {
		if (line.indexOf("|") === -1) return;
		const f = line.split("|");
		if (f.length < 7 || f[0] === "STATE") return;
		const abbr = f[0];
		const geoid = f[1] + f[2];
		const name = stripTypeTokens(f[4]);
		if (!name) return;
		rows += 1;
		known[geoid] = true;
		const isCounty = !/ city$/i.test(f[4].trim());

		// "St. Louis County" and "Saint Louis County" are the same place.
		const aliases = [name];
		if (/^ST /.test(name)) aliases.push("SAINT " + name.slice(3));
		if (/^SAINT /.test(name)) aliases.push("ST " + name.slice(6));
		if (/^MT /.test(name)) aliases.push("MOUNT " + name.slice(3));
		aliases.forEach(function (alias) {
			remember(ref, abbr + "|" + alias, geoid);
			rememberSpaceless(ref, abbr, alias, geoid);
			if (isCounty) {
				remember(counties, abbr + "|" + alias, geoid);
				rememberSpaceless(counties, abbr, alias, geoid);
			}
		});
	});

	return { ref: ref, counties: counties, known: known, rows: rows };
}

// state + bare municipality name -> the five digit county containing it. Entries
// whose "county" is not a county are dropped: Connecticut replaced its counties
// with planning regions in 2022, so the gazetteer now reports region codes there.
function loadTownReference(path, knownCounties) {
	const ref = {};
	let rows = 0;
	let notACounty = 0;

	fs.readFileSync(path, "utf8").split(/\r?\n/).forEach(function (line) {
		const f = line.split("\t");
		if (f.length < 4 || f[0] === "USPS") return;
		const abbr = f[0].trim();
		const geoid = f[1].trim();
		if (!/^\d{10}$/.test(geoid)) return;
		const county = geoid.slice(0, 5);
		if (!knownCounties[county]) {
			notACounty += 1;
			return;
		}
		const name = stripTypeTokens(f[3]);
		if (!name) return;
		rows += 1;
		remember(ref, abbr + "|" + name, county);
	});

	return { ref: ref, rows: rows, notACounty: notACounty };
}

const countyRef = loadCountyReference(COUNTY_REF);
print("county reference " + COUNTY_REF + ": " + countyRef.rows + " counties");

const townRef = { ref: {}, rows: 0, notACounty: 0, used: [] };
TOWN_REFS.forEach(function (townPath) {
	if (!fs.existsSync(townPath)) {
		print("town reference missing, skipped: " + townPath);
		return;
	}
	const part = loadTownReference(townPath, countyRef.known);
	Object.keys(part.ref).forEach(function (key) {
		remember(townRef.ref, key, part.ref[key]);
	});
	townRef.rows += part.rows;
	townRef.notACounty += part.notACounty;
	townRef.used.push(townPath);
});
print("town references " + JSON.stringify(townRef.used) + ": " + townRef.rows + " municipalities (" + townRef.notACounty + " skipped as non-county)");

const eavs = db.getCollection("EAVS");
print("collection EAVS documents: " + eavs.countDocuments({}));
print(APPLY ? "MODE: apply" : "MODE: dry run (set APPLY=true to write)");

function resolveCounty(doc, stateFips) {
	const parts = String(doc.juris_name || "").split(" - ");
	const segments = parts.length > 1 ? [parts[parts.length - 1], parts[0]] : [parts[0]];

	// 1. an explicit county name inside this state
	for (let i = 0; i < segments.length; i++) {
		if (!/COUNTY|PARISH|BOROUGH/i.test(segments[i])) continue;
		const bare = stripTypeTokens(segments[i]);
		const geoid = countyRef.counties[doc.state_abbr + "|" + bare] ||
			countyRef.counties[doc.state_abbr + "|" + bare.replace(/ /g, "")];
		if (geoid && geoid.slice(0, 2) === stateFips) return geoid;
	}

	// 2. the municipality, via the county-subdivision crosswalk
	for (let i = 0; i < segments.length; i++) {
		const county = townRef.ref[doc.state_abbr + "|" + stripTypeTokens(segments[i])];
		if (county && county.slice(0, 2) === stateFips) return county;
	}

	return null;
}

let total = 0;
let consistent = 0;
let repaired = 0;
let unresolved = 0;
const perState = {};
const examples = [];

eavs.find({}, { state_abbr: 1, state_fips: 1, county_fips: 1, juris_name: 1 }).forEach(function (doc) {
	total += 1;
	const abbr = doc.state_abbr;
	const stateFips = String(doc.state_fips || "").length === 2 ? String(doc.state_fips) : STATE_FIPS[abbr] || "";
	const countyFips = doc.county_fips === null || doc.county_fips === undefined ? "" : String(doc.county_fips);

	if (stateFips && countyFips.length === 5 && countyFips.slice(0, 2) === stateFips) {
		consistent += 1;
		return;
	}

	const bucket = perState[abbr] || (perState[abbr] = { repaired: 0, unresolved: 0 });
	const geoid = stateFips ? resolveCounty(doc, stateFips) : null;

	if (!geoid) {
		unresolved += 1;
		bucket.unresolved += 1;
		if (examples.length < 15) {
			examples.push(abbr + " " + doc.juris_name + " (was " + JSON.stringify(doc.county_fips) + ")");
		}
		return;
	}

	repaired += 1;
	bucket.repaired += 1;
	if (APPLY) {
		eavs.updateOne({ _id: doc._id }, { $set: { county_fips: geoid } });
	}
});

print("");
print("state  repaired  unresolved");
Object.keys(perState).sort().forEach(function (abbr) {
	print(abbr + "     " + perState[abbr].repaired + "         " + perState[abbr].unresolved);
});

print("");
print("documents scanned: " + total);
print("already consistent with state_fips: " + consistent);
print("resolvable rows: " + repaired);
print("unresolvable rows: " + unresolved);
print("examples of unresolvable rows: " + JSON.stringify(examples));
print(APPLY ? "done. documents updated: " + repaired : "dry run complete. documents that would change: " + repaired);
