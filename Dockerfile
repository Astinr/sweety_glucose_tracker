FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY client.jsx ReadingForm.jsx Trend.jsx style.css rules.js ./
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json index.html server.js db.js rules.js seed.js reports.js reminders.js insights.js ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
