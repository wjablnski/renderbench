# Base images pinned by version and digest (REQ-ENV-004).
FROM node:26.14.0-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.26.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile

FROM base AS mock-api
CMD ["node", "apps/mock-api/src/main.ts"]

FROM base AS shop
ARG APP
# The browser calls the API by its service name (REQ-ENV-003); prerendering uses an in-process API.
ENV NEXT_PUBLIC_MOCK_API_URL=http://mock-api:4000
RUN pnpm --filter "@renderbench/${APP}" build
WORKDIR /app/apps/${APP}
ENV MOCK_API_URL=http://mock-api:4000
CMD ["pnpm", "start"]

# The public dashboard (007) for local use: applies migrations, then serves on :3002 (`pnpm dashboard`).
FROM base AS dashboard
RUN pnpm --filter @renderbench/dashboard build
WORKDIR /app/apps/dashboard
CMD ["sh", "-c", "node /app/packages/db/src/migrate.ts && exec pnpm start"]

# Ships Node 26.14.0 and the Chromium build matching Playwright 1.65.2.
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5 AS runner
RUN npm install --global pnpm@12.26.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
ENTRYPOINT ["node", "packages/cli/src/main.ts"]
