FROM node:24-bookworm-slim AS client
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --include=dev
COPY shared /app/shared
COPY frontend ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend ./
COPY shared /app/shared
COPY --from=client /app/frontend/dist /app/frontend/dist
WORKDIR /app
COPY package.json ./
USER node
EXPOSE 3000
CMD ["node", "backend/server.js"]
