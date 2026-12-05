// Every jurisdiction the EAVS data addresses: the 50 states, DC and the territories.
// Kept as a module of its own because the router needs the same list the state page uses to
// decide what "detailed" means; two copies would drift.
export const FIPS_TO_ABBR = {
	"01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT",
	"10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL",
	"18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD",
	"25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE",
	"32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND",
	"39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
	"47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
	"55": "WI", "56": "WY", "60": "AS", "66": "GU", "69": "MP", "72": "PR", "78": "VI",
};

// `/state/99` or `/state/california` used to render an empty page. The id in the EAVS data is a
// zero-padded string, so "40" is known and "99" is not; the string check keeps a numeric 40 from
// passing, since Object.hasOwn would otherwise coerce it.
export function isSupportedStateId(id) {
	return typeof id === "string" && Object.hasOwn(FIPS_TO_ABBR, id);
}
