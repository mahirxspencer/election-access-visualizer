import { api } from "./client";
import { decodeBubbleSeries } from "./bubbleSeries";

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
// The compact series is expanded by decodeBubbleSeries, the same way the API packs it.
export async function getOklahomaVoterRegBubbles() {
	const { data } = await api.get("/voters/bubbles/census-block");
	return decodeBubbleSeries(data);
}
