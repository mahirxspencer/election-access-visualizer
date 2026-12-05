import assert from "node:assert/strict";
import test from "node:test";
import { isStatewideOnly, rowsForState } from "./stateRows.js";

test("keeps only the rows whose county GEOID belongs to the state", () => {
	const rows = [{ county_fips: "40001" }, { county_fips: "40003" }, { county_fips: "02000" }];

	assert.deepEqual(rowsForState(rows, "40"), [{ county_fips: "40001" }, { county_fips: "40003" }]);
	// The previous state's rows must not decide anything for the new state.
	assert.deepEqual(rowsForState(rows, "02"), [{ county_fips: "02000" }]);
	assert.deepEqual(rowsForState(rows, "06"), []);
	assert.deepEqual(rowsForState(null, "40"), []);
});

test("does not claim rows that carry no county GEOID", () => {
	// The Voter Registration rows are keyed by county name, so they must never decide which state
	// owns the map: doing that once blanked that tab's choropleth.
	assert.deepEqual(rowsForState([{ county: "Adair", percent_registered: 55 }], "40"), []);
});

test("treats a single statewide row as statewide-only and county rows as not", () => {
	assert.equal(isStatewideOnly([{ county_fips: "02000" }]), true);
	assert.equal(isStatewideOnly([{ county_fips: "72000" }]), true);
	assert.equal(isStatewideOnly([{ county_fips: "40001" }, { county_fips: "40003" }]), false);
	assert.equal(isStatewideOnly([]), false);
});
