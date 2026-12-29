FROM node:26-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:26-slim
ENV NODE_ENV=production PORT=8080 \
    PROFILE_PICTURES_FOLDER=/data/users PLATE_PICTURES_FOLDER=/data/plates LOG_PATH=/data/logs
WORKDIR /app/dist
COPY --from=build /app/node_modules ../node_modules
COPY --from=build /app/dist .
RUN mkdir -p /data/users /data/plates /data/logs && chown -R node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=3s --timeout=3s --start-period=60s \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/demo').then(({ ok }) => process.exit(ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "index.js"]
