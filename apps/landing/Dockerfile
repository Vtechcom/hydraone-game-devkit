# Static landing page, served by nginx on port 8080.
# The build context is the repository root, because the lockfile lives there:
#   docker build -f apps/landing/Dockerfile -t landing .

FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/landing/package.json apps/landing/
RUN pnpm install --frozen-lockfile --filter @hydraone-sdk/landing
COPY apps/landing apps/landing
# The page shows the version of the skill, read from this file.
COPY skills/hydraone-game/SKILL.md skills/hydraone-game/
# Only for a copy of the site at another address; see src/site.ts for the default.
ARG SITE_URL=
RUN SITE_URL="$SITE_URL" pnpm --filter @hydraone-sdk/landing build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY apps/landing/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/landing/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
