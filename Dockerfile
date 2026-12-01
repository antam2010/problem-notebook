FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build:node

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle-postgres ./drizzle-postgres
COPY --from=build --chown=node:node /app/scripts/migrate-postgres.mjs ./scripts/migrate-postgres.mjs
COPY --from=build --chown=node:node /app/scripts/create-user.mjs ./scripts/create-user.mjs
COPY --from=build --chown=node:node /app/lib/password.ts ./lib/password.ts
COPY --from=build --chown=node:node /app/node_modules/postgres ./node_modules/postgres
COPY --from=build --chown=node:node /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate-postgres.mjs && exec node server.js"]
