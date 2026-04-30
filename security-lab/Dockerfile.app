# Bedly Lab App Container
# Minimal Next.js development build for local security testing only
# Do NOT use this Dockerfile in production — it has no hardening
FROM node:20-alpine AS base
RUN npm install -g pnpm@latest
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS runner
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["pnpm", "dev"]
