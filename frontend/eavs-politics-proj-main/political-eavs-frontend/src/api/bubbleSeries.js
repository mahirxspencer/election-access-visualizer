// Expands the API's compact census-block series into the point objects the canvas overlay draws.
// The API sends one array of latitudes, one of longitudes and one character per point ("R"/"D"/"U"):
// 105,676 objects were 10.9 MB on the wire, this form is about 2 MB.
//
// Kept free of imports so it can be tested with `node --test`, without a browser or an API.
export function decodeBubbleSeries(series) {
	const lat = series?.lat ?? [];
	const lon = series?.lon ?? [];
	const parties = series?.parties ?? "";
	const length = Math.min(lat.length, lon.length, parties.length);

	// One object per point, built once here rather than in the render loop.
	const bubbles = new Array(length);
	for (let i = 0; i < length; i += 1) {
		bubbles[i] = { lat: lat[i], lon: lon[i], majorityParty: parties[i] };
	}
	return bubbles;
}
