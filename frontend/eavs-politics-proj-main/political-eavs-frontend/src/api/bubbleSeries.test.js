import assert from "node:assert/strict";
import test from "node:test";
import { decodeBubbleSeries } from "./bubbleSeries.js";

test("expands the parallel arrays into one point per block, in order", () => {
	const bubbles = decodeBubbleSeries({
		parties: "RDU",
		lat: [35.5, 36.25, 34],
		lon: [-97.1, -96.5, -95],
	});

	assert.deepEqual(bubbles, [
		{ lat: 35.5, lon: -97.1, majorityParty: "R" },
		{ lat: 36.25, lon: -96.5, majorityParty: "D" },
		{ lat: 34, lon: -95, majorityParty: "U" },
	]);
});

test("stops at the shortest array so a ragged payload cannot produce half a point", () => {
	const bubbles = decodeBubbleSeries({ parties: "RD", lat: [1, 2, 3], lon: [4, 5] });

	assert.equal(bubbles.length, 2);
	assert.deepEqual(bubbles[1], { lat: 2, lon: 5, majorityParty: "D" });
});

test("returns no points for an empty or missing payload", () => {
	assert.deepEqual(decodeBubbleSeries({ parties: "", lat: [], lon: [] }), []);
	assert.deepEqual(decodeBubbleSeries(undefined), []);
	assert.deepEqual(decodeBubbleSeries({}), []);
});
