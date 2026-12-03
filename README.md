# EAVS Politics Project

Full-stack project with a Spring Boot + MongoDB backend and React/Vite frontend for election administration, voter registration, voting equipment, CVAP, and felony policy visualizations.

## Project structure

```text
backend/server/                         Spring Boot API
frontend/eavs-politics-proj-main/
  political-eavs-frontend/                      React/Vite app
```

## Requirements

- Java 21
- Node.js 20+ or 22+
- MongoDB running locally, unless `MONGODB_URI` points to a remote database

## Backend

```bash
cd backend/server
chmod +x mvnw
./mvnw spring-boot:run
```

Default backend URL: `http://localhost:8080`

Important environment variables:

```bash
MONGODB_URI=mongodb://localhost:27017/electiondb
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Expected data layout

The API does not create or seed data; it reads these collections from the database named in
`MONGODB_URI` (default `electiondb`):

| Collection | Model | Used by |
| --- | --- | --- |
| `EAVS` | `Eavs` | every `/api/eavs/**` endpoint |
| `voterswithbubble` | `Voter` | every `/api/voters/**` endpoint (the `blockBubble` sub-document is required for `/api/voters/bubbles/census-block`) |
| `felony` | `FelonyPolicy` | `/api/felonyPolicies/**` |
| `cdCVAP` | `CDcvap` | CVAP lookups behind `/api/eavs/cvapPct/**` and the opt-in/opt-out comparison |
| `VoteResult` | `PoliticalPartyVotes` | `/api/stateVotes/**` (not present in the local dataset, so that endpoint returns empty) |

MongoDB collection names are case-sensitive, so `EAVS` and `cdCVAP` must keep their capitalisation.

Database names are only a connection setting: the dataset used during development lives in
`416project`, so those runs need

```bash
MONGODB_URI=mongodb://localhost:27017/416project ./mvnw spring-boot:run
```

Without it the API starts normally and answers every request with empty results, because the
default URI points at an empty `electiondb`.

#### Repairing `state_fips` in an existing dataset

Some EAVS extracts store `state_fips` divided by ten (Delaware `10` becomes `1`, South Carolina
`45` becomes `4`), which makes every FIPS-addressed endpoint return nothing. `state_abbr` survives
that import intact, so the codes can be rebuilt from it:

```bash
# read-only preview
mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-state-fips.js

# write the corrected values
APPLY=true mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-state-fips.js
```

`county_fips` is not repaired by that script. The current dataset was restored from a `mongodump`
archive, so it carries real five-digit GEOIDs (`"45001"`), but that extract was built by matching
jurisdiction names nationwide and 3,132 of the 6,461 rows name a same-titled county in another state
(`ANDERSON COUNTY` in SC is stored as `48001`, which is Anderson County, Texas). Treat any row whose
first two digits differ from `state_fips` as untrustworthy. `src/data/county-boundaries.json` covers
only CO/DE/OK/SC, so remapping the rest needs an external county FIPS table.

Data expectations that the code relies on:

- `state_fips` must be stored as a two-character zero-padded **string** (`"08"`, `"10"`, `"45"`), not a number.
  The models map it to `String` and the services compare literal FIPS values, so numeric or unpadded
  values (`8`) do not match any endpoint.
- `county_fips` must be the five-digit zero-padded **string** GEOID (`"45001"`); the county-level tables
  and choropleths key on it directly.
- `year` must be numeric (`2024`); every EAVS endpoint filters on it.
- Only Delaware (`"10"`), South Carolina (`"45"`), Oklahoma (`"40"`) and Colorado (`"08"`) carry detailed
  rows. Other states legitimately return empty payloads.

If the API returns empty results while the collections exist, check these three items first: database
name, collection names, and `state_fips` format.

## Frontend

```bash
cd frontend/eavs-politics-proj-main/political-eavs-frontend
npm install
npm run dev
```

Default frontend URL: `http://localhost:5173`

For production or non-proxied deployments, set:

```bash
VITE_API_BASE_URL=https://your-backend-domain.com/api
```

## Verification

Frontend checks used during cleanup:

```bash
npm run lint
npm run build
npm audit --audit-level=moderate
```

Backend verification requires Maven dependencies to be downloadable. If the wrapper is not executable after unzipping, run `chmod +x mvnw`.
