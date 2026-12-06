# =========================
# Etapa 1: Build (dependencias de producción)
# =========================
FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY src ./src


# =========================
# Etapa 2: Runtime
# =========================
FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/src ./src

EXPOSE 3000

CMD ["node", "src/server.js"]
