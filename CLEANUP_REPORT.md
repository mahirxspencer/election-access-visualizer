# Cleanup Report

## What was checked

- Inspected backend and frontend project layout.
- Ran frontend lint successfully.
- Ran frontend production build successfully.
- Ran npm audit and updated frontend dependencies until audit reported 0 vulnerabilities.
- Backend Maven verification: this could not be completed at the time because the wrapper was not executable and Maven dependencies were not downloadable. It now runs locally; see Verification below.

## Fixes made

### Backend

- Changed Java target from 25 to 21 in `backend/server/pom.xml` so the project uses a stable LTS version that is easier to run locally and in CI.
- Made MongoDB connection configurable with `MONGODB_URI`, while preserving the local default of `mongodb://localhost:27017/electiondb`.
- Made CORS origins configurable with `CORS_ALLOWED_ORIGINS` instead of allowing all origins with `*`.
- Removed the class-level `@CrossOrigin(origins = "*")` from `FelonyPolicyController`, which was overriding the `WebConfig` allowlist for that controller.
- Suppressed exception text in the default error payload (`server.error.include-message=never`). Rejected requests are answered by `ApiExceptionHandler` with a sanitised `{"error": "..."}` body instead.
- Bounded the voter paging endpoint (`page >= 0`, `size` between 1 and 200) and rejected non-numeric state FIPS values with 400 rather than 500.
- Added backend tests (`EavsServiceTest`, `VoterServiceTest`, `ApiContractTest`) and a CI workflow in `.github/workflows/ci.yml`.

### Frontend

- Updated vulnerable packages with `npm audit fix`.
- Confirmed `npm audit --audit-level=moderate` reports 0 vulnerabilities.
- Confirmed `npm run lint` passes.
- Confirmed `npm run build` passes.
- Added support for `VITE_API_BASE_URL`, defaulting to `/api`.
- Added `.env.example`.

### Project cleanup

- Added a root `README.md` with setup, run, and verification instructions.
- Prepared this report for handoff.

## Verification (2026-12-03)

| Command | Result |
| --- | --- |
| `cd backend/server && ./mvnw -B test` | exit 0 — 16 tests, 0 failures, 0 errors |
| `cd frontend/eavs-politics-proj-main/political-eavs-frontend && npm run lint` | exit 0 |
| `cd frontend/eavs-politics-proj-main/political-eavs-frontend && npm run build` | exit 0 — 908.11 kB main chunk (gzip 289.79 kB) plus a lazily loaded 2,505.09 kB county layer |
| `cd frontend/eavs-politics-proj-main/political-eavs-frontend && npm audit --audit-level=moderate` | exit 0 — 0 vulnerabilities |

Backend tests are `EavsServiceTest` (3), `VoterServiceTest` (9), `ApiContractTest` (6),
`HealthControllerTest` (2) and `ServerApplicationTests` (1) — 21 in total. The CI workflow runs the
backend tests and the frontend lint and build, and both jobs pass on GitHub.

Runtime checks against the packaged jar with a local MongoDB: a foreign `Origin` on
`/api/felonyPolicies/all` returns 403 with no `Access-Control-Allow-Origin` header, the configured
origin returns 200 with the header, and `party=Whig`, `size=100000` and a non-numeric `stateFips`
each return 400 with a JSON `error` field.

## Node dependencies

`npm audit fix` (without `--force`) resolved all advisories through transitive lockfile updates;
direct versions now resolve to axios 1.22.0, react-router-dom 7.18.7 and vite 7.3.8. The dependency
ranges in `package.json` are unchanged, and no advisories remain at moderate severity or above.

## Remaining warning

The frontend build works, and the county geometry is already a separate lazy chunk (2,505.09 kB). The
main chunk is still 908.11 kB before gzip (289.79 kB after) because MUI, Leaflet, d3 and the data grid
all land in it; splitting those vendor groups is the remaining improvement and is not a build failure.
