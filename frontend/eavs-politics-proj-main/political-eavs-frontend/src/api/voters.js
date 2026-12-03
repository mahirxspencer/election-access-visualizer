import { api } from "./client";

export async function getOklahomaVoterRegByCounty() {
	const { data } = await api.get("/voters/registration/by-county");
	return data;
}

// get GUI-19 registered voters by county with pagination and party filter
export async function getRegisteredVotersByCounty({ countyName, party, page, size }) {
	const params = new URLSearchParams();
	if (party) params.set("party", party); // "Dem" | "Rep" | "" (all)
	params.set("page", String(page));
	params.set("size", String(size));

	// Use the shared client so VITE_API_BASE_URL is honoured.
	const { data } = await api.get(
		`/voters/registered/${encodeURIComponent(countyName)}?${params.toString()}`
	);
	return data;
}

// get GUI-18 voter registration bubbles for Oklahoma.
// The API sends one array of latitudes, one of longitudes and one character per point
// ("R"/"D"/"U"): 105,676 objects were 10.9 MB on the wire, this form is about 2 MB.
export async function getOklahomaVoterRegBubbles() {
	const { data } = await api.get("/voters/bubbles/census-block");
	return decodeBubbleSeries(data);
}

function decodeBubbleSeries(series) {
	const lat = series?.lat ?? [];
	const lon = series?.lon ?? [];
	const parties = series?.parties ?? "";
	const length = Math.min(lat.length, lon.length, parties.length);

	// The canvas overlay expects one object per point, so the compact payload is expanded once
	// here rather than in the render loop.
	const bubbles = new Array(length);
	for (let i = 0; i < length; i += 1) {
		bubbles[i] = { lat: lat[i], lon: lon[i], majorityParty: parties[i] };
	}
	return bubbles;
}
