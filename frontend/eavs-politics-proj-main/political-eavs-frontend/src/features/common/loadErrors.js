// Records or clears the load error for one data source. Keying by source means a successful
// fetch of one panel cannot hide a failure in another.
export function markLoadError(setErrors, source, message) {
	setErrors((prev) => {
		if (!message && !(source in prev)) return prev;
		const next = { ...prev };
		if (message) next[source] = message;
		else delete next[source];
		return next;
	});
}
