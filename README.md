# KnowSphere AI

AI-Based Personal Knowledge Management and Smart Search Assistant.

## Tech Stack

- **Frontend:** React + Vite (JavaScript), Tailwind CSS, React Router, Lucide Icons, Supabase JS Client
- **Backend:** Vercel Serverless Functions (`/api`, Node.js)
- **AI:** Google Gemini API (`@google/genai`)

## Project Structure

```text
knowsphere-ai/
├── api/                  # Vercel serverless functions (Node.js)
│   └── health.js         # Health check endpoint (/api/health)
├── scripts/              # Local dev helpers for running /api with Vite
├── src/
│   ├── components/       # Reusable UI components
│   ├── context/          # React context providers
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Client utilities (e.g., Supabase client)
│   ├── pages/            # Route-level page components
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example          # Committed environment variable template
├── .env.local            # Local secrets (git-ignored)
└── vercel.json           # Vercel routing configuration
```

## Setup Steps

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and fill in your credentials:

   ```bash
   cp .env.example .env.local
   ```

   - `VITE_SUPABASE_URL` — Public Supabase project URL (safe for frontend)
   - `VITE_SUPABASE_ANON_KEY` — Public Supabase anon key (safe for frontend)
   - `SUPABASE_SERVICE_ROLE_KEY` — **Server-only** Supabase service role key (only use in `/api`)
   - `GEMINI_API_KEY` — **Server-only** Google Gemini API key (only use in `/api`)

3. **Run locally (Frontend + `/api` functions together)**

   ```bash
   npm run dev
   ```

   This starts:
   - Vite dev server at `http://localhost:5173`
   - Local `/api` server at `http://localhost:3001` (proxied from `/api/*` by Vite, with `.env.local` loaded)

   Alternatively, if you have linked the project to Vercel (`vercel link`), you can run:

   ```bash
   vercel dev
   ```

4. **Build & Lint**

   ```bash
   npm run build
   npm run lint
   ```
