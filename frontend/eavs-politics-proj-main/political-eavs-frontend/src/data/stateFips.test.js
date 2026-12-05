import assert from "node:assert/strict";
import test from "node:test";
import { FIPS_TO_ABBR, isSupportedStateId } from "./stateFips.js";

test("accepts the zero-padded codes the EAVS data uses", () => {
	assert.equal(isSupportedStateId("01"), true);
	assert.equal(isSupportedStateId("40"), true);
	assert.equal(isSupportedStateId("78"), true);
});

test("rejects anything that is not a supported code", () => {
	assert.equal(isSupportedStateId("99"), false);
	assert.equal(isSupportedStateId("40 "), false);
	assert.equal(isSupportedStateId("california"), false);
	assert.equal(isSupportedStateId(""), false);
	assert.equal(isSupportedStateId(undefined), false);
	// A numeric id would pass Object.hasOwn through coercion, which is why the guard checks the type.
	assert.equal(isSupportedStateId(40), false);
});

test("covers the fifty states, DC and the five territories", () => {
	assert.equal(Object.keys(FIPS_TO_ABBR).length, 56);
});
