# Legal Data Assistant — Brussels Privacy Hub

An educational pre-Parajudica compliance simulator built for law students at the **Vrije Universiteit Brussel / Brussels Privacy Hub**. Students explore how concrete data attributes—where data lives, how it is labelled, when systems are joined, what purpose it serves, and who queries it via AI—shift regulatory outcomes before formalizing rules in Parajudica.

## Features

- **VUB / Brussels Privacy Hub Aesthetic:** Minimalist academic tech design with deep VUB cobalt blue (`#2b4188`), warm amber-orange (`#e85d04`), frosted glass cards, and interactive 3D background (`TubesBackground` + `PrivacyMeshBackground`).
- **Zero-Friction Authentication:** Instant Sign Up & Login (`bcryptjs` password hashing + `HttpOnly`, `SameSite=Lax` signed HS256 JWT session cookies).
- **Persistent ChatGPT-Style Workspace (Neon PostgreSQL):**
  - Left sidebar with `+ New Case Session`, 4 pre-loaded educational scenario presets, and persistent session history (rename, switch, delete).
  - Top **5-Parameter Context Control Bar** (`data_source`, `label_and_lifecycle`, `processing_purpose`, `system_architecture`, `querying_role`).
  - **Inspect Raw Data Record** drawer showing live-updating synthetic JSON, ISO 20022 `<PstlAdr>` XML, or SQL join payloads.
  - **Before vs. After Rule Shift Badge** automatically comparing parameter shifts mid-conversation and highlighting triggered regulatory tensions.
- **Server-Side Google Gemini AI + Deterministic Fallback:**
  - `/api/chat` reads `GEMINI_API_KEY` strictly on the server, runs deterministic pre-evaluation, enforces a 4-part pedagogical response structure, applies per-user rate limiting, and falls back to deterministic rule-based evaluation if upstream quotas return `429`/`503`.

## Project Structure

- `app/` — Next.js App Router pages, favicons, and REST API route handlers (`api/auth/*`, `api/presets`, `api/sessions/*`, `api/chat`).
- `src/` — Client components (`LandingPage`, `WorkspaceView`, `ContextControlBar`, `RawRecordDrawer`, `LoginModal`, `TubesBackground`, `PrivacyMeshBackground`), services, and shared types.
- `lib/` — Server database pool (`db.ts`), JWT/bcrypt auth (`auth.ts`), sliding-window rate limiter (`rateLimit.ts`), Zod schemas (`validation.ts`), and deterministic compliance engine (`complianceEngine.ts`).
- `database/` — PostgreSQL DDL (`schema.sql`) and scenario presets (`seed.sql`).

## Local Setup

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your secrets:
   ```env
   DATABASE_URL=postgresql://user:password@host/db?sslmode=require
   GEMINI_API_KEY=your_google_ai_studio_api_key
   GEMINI_MODEL=gemini-flash-lite-latest
   JWT_SECRET=a_random_64_char_secret
   FRONTEND_ORIGIN=http://localhost:3000
   ```

3. **Initialize Neon PostgreSQL schema and presets:**
   Run `database/schema.sql` followed by `database/seed.sql` against your Neon database.

4. **Start the development server:**
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Deploying on Render + Neon

1. Push the repository to GitHub (`.env*` and `.neon` are excluded by `.gitignore`).
2. Create a **Web Service** on Render connected to the GitHub repository:
   - **Build Command:** `pnpm install && pnpm build`
   - **Start Command:** `pnpm start`
3. Add environment variables in Render Dashboard:
   - `DATABASE_URL` (your Neon PostgreSQL connection string)
   - `GEMINI_API_KEY` (server-side Google Gemini API key)
   - `GEMINI_MODEL` (`gemini-flash-lite-latest`)
   - `JWT_SECRET` (random 64-character hex string)
   - `FRONTEND_ORIGIN` (`https://your-service.onrender.com`)
