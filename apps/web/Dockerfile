FROM node:24-slim AS base
RUN npm install -g pnpm@11.9.0
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/api/package.json packages/api/
COPY packages/auth/package.json packages/auth/
COPY packages/config/package.json packages/config/
COPY packages/db/package.json packages/db/
COPY packages/env/package.json packages/env/
COPY packages/game/package.json packages/game/
COPY packages/ingest/package.json packages/ingest/
COPY packages/ui/package.json packages/ui/
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --store-dir /pnpm-store

FROM deps AS builder
COPY . .
ENV NODE_ENV=production
# the build evaluates the auth config; the real secret comes from compose at runtime
RUN cd apps/web && SKIP_ENV_VALIDATION=1 BETTER_AUTH_SECRET=build-time-placeholder-secret-not-used-at-runtime pnpm run build

FROM deps AS runner
ENV NODE_ENV=production
COPY --from=builder /app/apps/web/.output /app/apps/web/.output
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/apps/web/package.json /app/apps/web/package.json

ENV HOST=0.0.0.0
ENV PORT=3001
EXPOSE 3001

# SSR chunks require workspace dependencies at runtime
WORKDIR /app/apps/web
CMD ["node", ".output/server/index.mjs"]
