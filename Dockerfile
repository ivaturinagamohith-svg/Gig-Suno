FROM node:22-alpine AS builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV EVIDENCE_DIR=/app/data/evidence

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/migrations ./migrations
RUN mkdir -p /app/data/evidence && chown -R node:node /app/data

USER node
EXPOSE 3000
CMD ["node", "dist-server/server/index.js"]
