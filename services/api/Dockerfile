# TruSpend API + web app in one image. Build from the repository root:
#   docker build -f services/api/Dockerfile -t truspend-api .
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY services/api/package.json services/api/
COPY apps/web/package.json apps/web/
COPY network/chaincode/truspend/package.json network/chaincode/truspend/
RUN npm ci --no-audit --no-fund
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY services/api/package.json services/api/
COPY apps/web/package.json apps/web/
COPY network/chaincode/truspend/package.json network/chaincode/truspend/
RUN npm ci --omit=dev --omit=optional --workspace services/api --no-audit --no-fund

FROM node:24-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000 DATA_DIR=/data WEB_DIST_DIR=/app/web
WORKDIR /app/services/api
COPY --from=deps /app/node_modules /app/node_modules
# The API's local ledger simulator runs the chaincode's rules directly.
COPY network/chaincode/truspend/package.json /app/network/chaincode/truspend/
COPY network/chaincode/truspend/lib /app/network/chaincode/truspend/lib
COPY services/api/package.json ./
COPY services/api/src ./src
COPY --from=build /app/apps/web/dist /app/web
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
