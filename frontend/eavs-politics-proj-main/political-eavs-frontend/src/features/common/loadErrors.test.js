import assert from "node:assert/strict";
import test from "node:test";
import { markLoadError } from "./loadErrors.js";

// Stands in for React's setState: applies the updater and remembers the resulting state.
function stateHolder(initial = {}) {
	const holder = { current: initial };
	holder.setErrors = (update) => {
		holder.current = update(holder.current);
	};
	return holder;
}

test("records a message per source so one panel cannot hide another failure", () => {
	const state = stateHolder();

	markLoadError(state.setErrors, "bubbles", "Could not load voter bubbles.");

	assert.deepEqual(state.current, { bubbles: "Could not load voter bubbles." });
});

test("clears only the named source", () => {
	const state = stateHolder({ bubbles: "bubbles failed", cvap: "cvap failed" });

	markLoadError(state.setErrors, "bubbles", null);

	assert.deepEqual(state.current, { cvap: "cvap failed" });
});

test("keeps the previous state when clearing a source that has no error", () => {
	const initial = { cvap: "cvap failed" };
	const state = stateHolder(initial);

	markLoadError(state.setErrors, "bubbles", null);

	// Same object, so React can skip the re-render.
	assert.equal(state.current, initial);
});
