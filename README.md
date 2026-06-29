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
