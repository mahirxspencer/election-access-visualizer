# Cleanup Report

## What was checked

- Inspected backend and frontend project layout.
- Ran frontend lint successfully.
- Ran frontend production build successfully.
- Ran npm audit and updated frontend dependencies until audit reported 0 vulnerabilities.
- Attempted backend Maven verification. The original Maven wrapper was not executable, and this sandbox cannot download Maven dependencies from Maven Central, so full backend test execution could not be completed here.

## Fixes made

### Backend

- Changed Java target from 25 to 21 in `backend/server/pom.xml` so the project uses a stable LTS version that is easier to run locally and in CI.
- Made MongoDB connection configurable with `MONGODB_URI`, while preserving the local default of `mongodb://localhost:27017/electiondb`.
- Made CORS origins configurable with `CORS_ALLOWED_ORIGINS` instead of allowing all origins with `*`.
- Added readable error messages during development with `server.error.include-message=always`.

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

## Remaining warning

The frontend build works, but Vite reports a large JS chunk of about 2.38 MB before gzip. This is not a build failure, but it is worth improving through route-based lazy loading or manual chunking.
