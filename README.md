# Legal Data Assistant — Brussels Privacy Hub

An educational pre-Parajudica guided case-intake assistant built for law students at the **Vrije Universiteit Brussel / Brussels Privacy Hub**. Students explore and uncover concrete data facts—where data lives, how it is labelled, lifecycle state, cross-source joins or AI access, original vs. new purpose, applicable rules, and actor scope—through natural step-by-step discovery before formalizing legal logic in Parajudica.

## Features

- **VUB / Brussels Privacy Hub Aesthetic:** Minimalist academic tech design with VUB cobalt blue (`#2b4188`), warm amber-orange (`#e85d04`), frosted glass surfaces, and interactive 3D background (`TubesBackground` + `PrivacyMeshBackground`).
- **Zero-Friction Authentication:** Instant Sign Up & Login (`bcryptjs` password hashing, strict email + strong password validation, and `HttpOnly`, `SameSite=Lax` signed HS256 JWT cookies).
- **Guided Conversational Case Intake (Neon PostgreSQL + Google Gemini):**
  - Clean ChatGPT-style workspace with `+ New Case Session` and persistent **Case History** (rename, switch, delete).
  - Warm conversational greeting on `"hey"` or new sessions followed by 1–2 targeted discovery questions per turn—no generic essay dumps or static pre-filled dropdowns.
  - Dynamic **Case Facts Tracker (0/7)** populated strictly from facts shared in the conversation, plus an **Analyze Now** action to summarize collected facts, tensions, and readiness for Parajudica.
  - Server-side Google Gemini streaming (`/api/chat`) with per-user rate limiting and a conversational fallback if upstream quotas return `429`/`503`.

## Project Structure

- `app/` — Next.js App Router pages, favicons, and REST API routes (`api/auth/*`, `api/sessions/*`, `api/chat`).
- `src/` — Client components (`LandingPage`, `WorkspaceView`, `LoginModal`, `TubesBackground`, `PrivacyMeshBackground`), API client, and shared types.
- `lib/` — PostgreSQL pool (`db.ts`), JWT/bcrypt auth (`auth.ts`), rate limiter (`rateLimit.ts`), Zod schemas (`validation.ts`), and dynamic case-intake helper (`caseIntake.ts`).
- `database/` — PostgreSQL DDL (`schema.sql`).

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

3. **Initialize Neon PostgreSQL schema:**
   Run `database/schema.sql` against your Neon database.

4. **Start the development server:**
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
