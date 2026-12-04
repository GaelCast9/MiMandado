# =========================
# Etapa 1: Build
# =========================
FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG VITE_API_URL=/mimandado-api
ARG VITE_BASE_PATH=/mimandado/
ARG VITE_APP_ENV=prod

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_BASE_PATH=$VITE_BASE_PATH
ENV VITE_APP_ENV=$VITE_APP_ENV

RUN npm run build


# =========================
# Etapa 2: Runtime
# =========================
FROM nginx:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
