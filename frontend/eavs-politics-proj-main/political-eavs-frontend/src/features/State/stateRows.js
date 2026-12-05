// A county GEOID starts with its state's two digits, which is enough to tell whether a row belongs
// to the state on screen. After a client-side state change the previous state's rows are still in
// memory for a render, and they once hid Oklahoma's map and then left Alaska drawing zeros.
export function rowsForState(rows, stateId) {
	return (rows ?? []).filter((row) => String(row.county_fips ?? "").startsWith(stateId ?? ""));
}

// Alaska, Puerto Rico and the territories are published as one statewide row whose GEOID ends in
// "000" instead of county rows, and a county choropleth of that row would be all zeros.
export function isStatewideOnly(rows) {
	return rows.length > 0 && rows.every((row) => String(row.county_fips ?? "").endsWith("000"));
}
