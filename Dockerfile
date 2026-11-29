FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json .npmrc ./
COPY shared/package.json shared/
COPY frontend/package.json frontend/
COPY backend/package.json backend/

RUN npm ci --ignore-scripts

COPY . .
RUN npm run build


FROM node:24-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY .npmrc ./
COPY backend/package.json ./package.json
RUN npm install --omit=dev --ignore-scripts

COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/frontend/dist/frontend/browser ./frontend/dist/frontend/browser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]
