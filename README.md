# Hearth — Household & Personal Tracking App

A self-hosted web app for managing multiple households (chores, weekly dinner planning, member invites) alongside private personal tracking (weight & body metrics with 7-day moving averages).

## Stack
- **Framework**: Next.js (App Router) + TypeScript + Tailwind CSS
- **Database**: PostgreSQL 16 + Drizzle ORM
- **Auth**: Better Auth (email/password + HTTP-only sessions)
- **Charts**: Recharts
- **Self-Hosting**: Docker & Docker Compose

## Local Development

1. Copy `.env.example` to `.env` and adjust secrets if desired:
   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL via Docker Compose:
   ```bash
   docker compose up -d db
   ```

3. Install dependencies and push the database schema:
   ```bash
   pnpm install
   pnpm db:push
   ```

4. Start the dev server:
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Self-Hosting with Docker Compose

1. Create a `.env` file with a strong `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and your `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL`.
2. Start the stack:
   ```bash
   docker compose up -d --build
   ```
3. Apply database migrations:
   ```bash
   pnpm db:migrate
   ```

## Scripts
- `pnpm dev` — Start Next.js dev server
- `pnpm build` — Build standalone production bundle
- `pnpm typecheck` — TypeScript check
- `pnpm lint` — ESLint
- `pnpm test` — Run Vitest unit tests
- `pnpm db:generate` — Generate Drizzle migrations
- `pnpm db:push` — Push schema directly to PostgreSQL
- `pnpm db:migrate` — Run generated Drizzle migrations
