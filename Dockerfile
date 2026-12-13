FROM node:26-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@12.4.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build:all

ENV NODE_ENV=production
ENV PORT=4000
ENV SERVE_STATIC=true

EXPOSE 4000

CMD ["pnpm", "start"]
