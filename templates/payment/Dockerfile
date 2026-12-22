FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund --ignore-scripts
COPY . .
RUN npm run build && mkdir -p dist && npm prune --omit=dev --ignore-scripts

FROM node:24-slim
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
WORKDIR /app
COPY --from=build /app/package.json /app/hydraone.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
# The server runs the race rules that the browser runs.
COPY --from=build /app/src ./src
COPY --from=build /app/dist ./dist
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "--experimental-strip-types", "server/index.ts"]
