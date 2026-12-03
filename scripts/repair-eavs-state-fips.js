// Rebuilds EAVS.state_fips from state_abbr.
//
// The current dataset lost a decimal place on import: state_fips holds the real
// FIPS code divided by ten (Delaware 10 -> 1, South Carolina 45 -> 4), so the
// API cannot find any state by its documented FIPS code. state_abbr is intact for
// all 56 jurisdictions, so the codes can be restored from it.
//
// Dry run (default, read-only):
//   mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-state-fips.js
//
// Apply:
//   APPLY=true mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-state-fips.js
//
// county_fips is NOT repaired here. It holds the state code times 100 (4500 for
// every South Carolina row), which cannot be turned back into real county codes;
// that needs the original EAVS extract.

const APPLY = String(process.env.APPLY || "").toLowerCase() === "true";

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

const eavs = db.getCollection("EAVS");
print("collection EAVS documents: " + eavs.countDocuments({}));
print(APPLY ? "MODE: apply" : "MODE: dry run (set APPLY=true to write)");

let pending = 0;
let touched = 0;

Object.keys(STATE_FIPS).forEach(function (abbr) {
	const target = STATE_FIPS[abbr];
	const filter = { state_abbr: abbr, state_fips: { $ne: target } };
	const total = eavs.countDocuments({ state_abbr: abbr });
	if (total === 0) return;

	const mismatched = eavs.countDocuments(filter);
	if (mismatched === 0) return;

	pending += mismatched;
	touched += 1;

	if (APPLY) {
		const result = eavs.updateMany(filter, { $set: { state_fips: target } });
		print(abbr + " -> " + target + ": " + mismatched + " repaired");
	} else {
		print(abbr + " -> " + target + ": " + mismatched + " of " + total + " would change");
	}
});

const unmapped = eavs.distinct("state_abbr").filter(function (abbr) {
	return !STATE_FIPS[abbr];
});

print("jurisdictions touched: " + touched);
print("unmapped state_abbr values: " + JSON.stringify(unmapped));
print(APPLY ? "done. documents updated: " + pending : "dry run complete. documents that would change: " + pending);
