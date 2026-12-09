# Election Access Visualizer

Full-stack project with a Spring Boot + MongoDB backend and React/Vite frontend for election administration, voter registration, voting equipment, CVAP, and felony policy visualizations.

## Demo

![Walkthrough of the equipment tables, Oklahoma's county map with voter bubbles and registration table, and South Carolina's equipment overlay](docs/demo/demo.gif)

[Download the 38-second recording (MP4, 2.5 MB)](docs/demo/demo.mp4).

The recording runs against the development dataset: the 2024 equipment tables, Oklahoma's county
choropleth and 105,676-point census-block bubble overlay, voter registration by county, and South
Carolina's CVAP score with the equipment-type overlay. It is local only; this repository does not
host a public instance. The registration view shows county aggregates; individual voter names are
not shown.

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

The API binds every interface (Spring Boot's default) and has no authentication, so anyone on the
same network can query it. On an untrusted network start it with `--server.address=127.0.0.1`.

`GET /api/health` answers `{"status":"ok","database":"up"}` with 200 when MongoDB replies to a ping, and 503 with `{"status":"degraded","database":"down"}` when it does not. This matters because the API starts normally even when the database is unreachable and then serves empty results for every endpoint. The driver's server-selection timeout is set to 2 s by `eavs.mongo.server-selection-timeout-ms` (`MongoClientConfig`): its 30 s default turns an unreachable database into a half-minute hang on every endpoint, the health probe included. The property is applied after the connection string, so it overrides `serverSelectionTimeoutMS` in `MONGODB_URI`; raise it for a slow or remote primary.

Important environment variables:

```bash
MONGODB_URI=mongodb://localhost:27017/electiondb
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Docker

`backend/server/Dockerfile` builds a two-stage image: Maven packages the jar, then a JRE image runs
it as an unprivileged user. The container listens on an injected `PORT` (8080 when unset) and gives
the JVM 60% of the container's memory as heap:

```bash
docker build -t eavs-api backend/server
docker run --rm -p 8080:8080 \
  -e MONGODB_URI="mongodb+srv://user:password@cluster.example/416project" \
  -e CORS_ALLOWED_ORIGINS="https://your-frontend.example" \
  -e EAVS_MONGO_SERVER_SELECTION_TIMEOUT_MS=10000 \
  eavs-api
```

The image contains no database, so `MONGODB_URI` must reach one; `/api/health` answers 200 only
after that connection succeeds. Replace every placeholder before you run it: a string that does not
start with `mongodb://` or `mongodb+srv://` stops the container at start-up with `The connection
string is invalid`, and a valid string that reaches nothing still starts it, with `/api/health`
answering 503. Raise the server-selection timeout for a remote database: the 2 s default is tuned
for a local MongoDB, and against a cold or distant Atlas primary it makes the
health probe fail (and a host restart the service) before the driver has found a server. Atlas also
refuses addresses that are not on its Network Access list, so allow the host's egress addresses (or
`0.0.0.0/0`) before the first deploy, or `/api/health` stays 503. On a host such as Render, create a
Docker service with `backend/server` as its root directory, set the same variables, and use
`/api/health` as the health check path.

The API has no authentication (see above), so a public deployment exposes every endpoint to anyone
with the URL, including the paged voter names behind `/api/voters/registered/{county}`.

#### Trying the image against a database

MongoDB can also run in a container on the same Docker network, which gives the image a database
without a host install:

```bash
docker network create eavs
docker run -d --name eavs-mongo --network eavs mongo:8
docker run --rm -p 8081:8080 --network eavs \
  -e MONGODB_URI="mongodb://eavs-mongo:27017/416project" \
  eavs-api
```

That database starts empty: `/api/health` on `http://localhost:8081` answers
`{"status":"ok","database":"up"}`, and `/api/voters/registration/by-county` returns `[]`. Port
8081 keeps this clear of the API from the Backend section, which uses 8080. Remove the test
container and network when you are done:

```bash
docker rm -f eavs-mongo
docker network rm eavs
```

To use the MongoDB on the host instead, point the container at it by name. Docker Desktop
forwards `host.docker.internal` to the host, so the image also runs against the development
`416project` database:

```bash
docker run --rm -p 8082:8080 \
  -e MONGODB_URI="mongodb://host.docker.internal:27017/416project" \
  eavs-api
```

Port 8082 lets this run beside the empty database above. On Linux, `host.docker.internal` is not
defined by default and a container cannot reach a server bound to the host loopback, so start
MongoDB on an address the container can reach.

### Expected data layout

The API does not create or seed data; it reads these collections from the database named in
`MONGODB_URI` (default `electiondb`):

| Collection | Model | Used by |
| --- | --- | --- |
| `EAVS` | `Eavs` | every `/api/eavs/**` endpoint |
| `voterswithbubble` | `Voter` | `/api/voters/registration/by-county`, `/api/voters/bubbles/census-block` and `/api/voters/registered/{county}` (the `blockBubble` sub-document is required for the bubble series) |
| `felony` | `FelonyPolicy` | `/api/felonyPolicies/**` |
| `cdCVAP` | `CDcvap` | CVAP lookups behind `/api/eavs/cvapPct/**` and the opt-in/opt-out comparison |

MongoDB collection names are case-sensitive, so `EAVS` and `cdCVAP` must keep their capitalisation.

Three indexes carry the voter and EAVS endpoints:

```bash
mongosh "mongodb://localhost:27017/416project" --eval \
  'db.voterswithbubble.createIndex({Census_Block: 1, "blockBubble.lon": 1, "blockBubble.lat": 1, "blockBubble.majorityParty": 1}, {name: "bubbles_covered"})'

mongosh "mongodb://localhost:27017/416project" --eval \
  'db.voterswithbubble.createIndex({County_Desc: 1, PolitalAff: 1}, {name: "county_party"})'

mongosh "mongodb://localhost:27017/416project" --eval \
  'db.EAVS.createIndex({state_fips: 1, year: 1}, {name: "state_year"}); db.EAVS.createIndex({year: 1}, {name: "year"})'
```

`bubbles_covered` turns the census-block grouping into a covered distinct scan over 105,676 index
keys (about 1 s, zero documents read) instead of a collection scan over the 2,076,913 voters (about
3.6 s). `county_party` is what makes the county lookups cheap: counting one county's voters drops
from 2,412 ms to 15 ms and the paged name list from 725 ms to about 16 ms. The EAVS indexes cover
`findByStateFipsAndYear` and `findByYear`, the two queries behind every `/api/eavs/**` endpoint.

Two voter views are too expensive to recompute per request: grouping 2.08M voters by county and by
census block each cost about 2.3 s of scanning. The collection is a static extract that no endpoint
writes, so both are computed once per process and reused — `/api/voters/registration/by-county`
answers in about 5 ms after its first call, down from 3.8 s on every request. Restart the API after
loading a new extract to pick up the change.

Both views are also warmed as soon as the application is ready (`VoterCacheWarmup`), on a daemon
thread, so the first visitor does not pay for the scans, and start-up is not delayed: `/api/health`
answers immediately. Against the development dataset the two scans take 12-20 s together on this
machine (5 s for the counties and 7.7 s for the bubbles in the quickest run), after which both views
are served from memory. Each cache has its own lock, so two requests for the *same* view never scan
twice; a request for a view whose warm-up has not started yet still scans alongside the other one,
which costs about 12 s instead of 7 s because the two scans compete for the database. Set
`eavs.cache-warmup.enabled=false` to fall back to warming on first request.

The bubble payload is sent as three parallel arrays (latitudes, longitudes, and one party character
per point) with coordinates rounded to five decimals, instead of one object per block. That is
2.1 MB, or 0.7 MB gzipped, for the same 105,676 points; the object form was 10.9 MB, or 2.7 MB
gzipped. Once the start-up warm-up has finished, every request is answered from memory in 0.07-0.6 s
over localhost; the spread is the 2 MB of serialisation and transfer, not recomputation. A request
that arrives mid-warm-up may still run its own scan, competing with the warm-up.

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

`county_fips` is not repaired by that script. The dataset was restored from a `mongodump` archive, so
it carries real five-digit GEOIDs (`"45001"`), but that extract resolved county codes against the
national county list without regard to state: 3,132 of the 6,461 rows named a same-titled county
elsewhere (`ANDERSON COUNTY` in SC was `48001`, Anderson County, Texas).
`scripts/repair-eavs-county-fips.js` rewrites every row whose county code does not start with its own
`state_fips`, using the county named in the jurisdiction when it states one (`CITY OF ALMA - BUFFALO
COUNTY`) and the Census county-subdivision gazetteer when the unit is a town or city (`FRANKLIN` is
Franklin town, in Hancock County, not Franklin County; Connecticut needs the 2020 edition of the
gazetteer because the 2023 one reports planning regions there instead of counties). It refuses to
guess, so jurisdictions it cannot place are left alone:

```bash
# one-off references, then dry run / apply (download commands in the script header)
mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-county-fips.js
APPLY=true mongosh "mongodb://localhost:27017/416project" --quiet --file scripts/repair-eavs-county-fips.js
```

57 rows keep a foreign code after that run: 56 Wisconsin cities that genuinely span two counties
(Abbotsford, Appleton, Marshfield) and Lincoln, Maine, where a town and a plantation share the name.
The script is idempotent: a second run finds nothing left to change. Treat any remaining row whose
first two digits differ from `state_fips` as untrustworthy.

County geometry is independent of those rows: `src/data/county-boundaries.json` holds all 3,221 counties
and `scripts/build-county-boundaries.js` regenerates it from the Census-derived boundaries published with
the Plotly datasets. It is imported dynamically in `StatePage.jsx`, so its 2.4 MB arrives only on a state
page that draws counties instead of in the main bundle.

`StatePage.jsx` maps every EAVS FIPS code to its state abbreviation, so the county choropleth, county
table and equipment overlay are available for all 56 jurisdictions. The CVAP comparison stays limited to
`POLITICAL_PARTY_DETAILED = ["DE", "SC"]`, because those are the only two states with CVAP rows.

Data expectations that the code relies on:

- `state_fips` must be stored as a two-character zero-padded **string** (`"08"`, `"10"`, `"45"`), not a number.
  The models map it to `String` and the services compare literal FIPS values, so numeric or unpadded
  values (`8`) do not match any endpoint.
- `county_fips` must be the five-digit zero-padded **string** GEOID (`"45001"`); the county-level tables
  and choropleths key on it directly.
- `year` must be numeric (`2024`); every EAVS endpoint filters on it.
- EAVS covers all 56 jurisdictions and 49 of them carry more than one county (California has 58 rows,
  Texas 254). Alaska, DC, Puerto Rico, Guam, the US Virgin Islands, American Samoa and the Northern
  Mariana Islands carry a single state-level row.
- The CVAP and vote collections are much narrower than EAVS: `countyCVAP`, `cdCVAP` and both `Dem-rep ...`
  collections hold Delaware and South Carolina only, so the CVAP comparison and opt-in/opt-out views are
  empty for other states until that data is added.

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

Frontend checks:

```bash
npm run lint
npm test
npm run build
npm audit --audit-level=moderate
```

`npm test` runs the front-end unit tests with Node's built-in test runner, so there is no test
framework to install: 16 tests across five files. `bubbleSeries.test.js` covers the compact bubble
payload, `stateFips.test.js` the accepted FIPS codes, `stateRows.test.js` which rows belong to the
state that loaded them, `loadErrors.test.js` the per-source error tracking behind the banner, and
`scripts/split-county-boundaries.test.js` the splitter's per-state output and its skip and rebuild
rules.

No test mounts a React component, so the state page's data loading is verified in the browser
rather than in the suite.

Backend checks use the same wrapper: `cd backend/server && ./mvnw -B test` runs the 28 backend tests, and they pass without a MongoDB instance. Maven dependencies must be downloadable. If the wrapper is not executable after unzipping, run `chmod +x mvnw`.

## License

[MIT](LICENSE) © 2026 mahirxspencer for the code in this repository.

Two things that license does not cover:

- **Dependencies.** Most are permissive: React, MUI and axios are MIT, d3 is ISC, and Leaflet is
  BSD-2-Clause. The exception is `react-leaflet` 5 and `@react-leaflet/core` 3, both
  under the **Hippocratic License 2.1** — not OSI-approved, and it requires the license and
  copyright notice to accompany any copy. The built bundle carries none of those notices (Vite's
  minification drops comments), so a redistributed build has to ship them itself:
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) holds every production dependency's license
  text, and `node scripts/generate-notices.js` regenerates it after a dependency change. The
  packaged backend jar likewise bundles Apache-2.0 dependencies (Spring Boot, the MongoDB driver).
- **Data.** The EAVS extract and the voter registration records live in MongoDB and are not
  committed. `src/data/county-boundaries.json` is derived from US Census county boundaries (public
  domain) via Plotly's MIT-licensed datasets mirror. Check each source's terms before redistributing
  a dataset.
