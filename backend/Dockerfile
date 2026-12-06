FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY nest-cli.json ./
COPY tsconfig*.json ./
COPY src ./src

RUN npm run build


FROM node:22-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# The release version, baked in so an image always reports its own version on
# GET /health — including after a rollback to an older image. The release
# workflow passes it; a local build reports "dev". Never set APP_VERSION on the
# host as well: it would override this value (docs/deployment.md).
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

USER node

EXPOSE 3000

# Migrations are not run here: the deploy workflow runs
# `node dist/database/migrate.js` from this same image before deploying it.
CMD ["node", "dist/main"]
