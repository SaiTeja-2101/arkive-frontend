# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Frontend for **Arkive**, an AI-powered cloud storage product with semantic search. Two surfaces in this repo:

- `/` — marketing landing (sections composed in `app/page.tsx`)
- `/dashboard` — authenticated app shell (sidebar, search palette, uploads, chat)
- `/auth/callback` — Supabase OAuth code-exchange route handler

The backend is a separate service (`arkive-backend`, default `http://localhost:4000`). Supabase (auth + storage signed URLs) is fully wired; Google OAuth flows through Supabase.

## Commands

| Task | Command |
|---|---|
| Dev server (Turbopack) | `npm run dev` |
| Production build | `npm run build` |
| Run prod build | `npm run start` |
| Lint | `npm run lint` |

No test suite is configured.

`next lint` was removed in Next 16; `npm run lint` invokes `eslint` directly via the flat config in `eslint.config.mjs`.

### Environment

`.env.local` must define:

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key
- `NEXT_PUBLIC_API_URL` — `arkive-backend` base URL (falls back to `http://localhost:4000` in `lib/api.ts` and `app/dashboard/page.tsx`)

The `NEXT_PUBLIC_*` prefix is required because both Supabase clients and `apiFetch` run in browser contexts.

## Tech stack — versions matter

- **Next.js 16.2.6** — App Router, Turbopack default, **async request APIs** (`cookies()`, `headers()`, `params`, `searchParams` all return Promises — `await` them). Read the local docs in `node_modules/next/dist/docs/` before touching framework features; many APIs differ from Next 14/15.
- **React 19.2** (canary, bundled with the App Router)
- **TypeScript 5** strict, no `any`
- **Tailwind CSS v4** via `@tailwindcss/postcss`. Uses `@theme inline` and `@custom-variant dark` (class-based). Not the Tailwind 3 `tailwind.config.js` model.
- **framer-motion ^12.38** (project ships v12; design spec referenced v11 — v12 is API-compatible)
- **next-themes ^0.4** wrapped in `components/theme-provider.tsx`. `defaultTheme="dark"`, `enableSystem`.

## Theming system (most non-obvious thing in this repo)

CSS variables in `app/globals.css` define the entire palette:

- **Light mode** lives in `:root` (baseline)
- **Dark mode** overrides via `.dark { ... }` — the class is added to `<html>` by next-themes
- Variables are bridged to Tailwind utilities through `@theme inline { --color-bg: var(--bg); ... }`, so you write classes like `bg-bg`, `bg-surface`, `bg-card`, `text-fg`, `text-heading`, `text-muted`, `text-accent`, `bg-accent`, `bg-accent-subtle`, `border-line`, `border-line-strong`, `border-accent-border`, `text-accent-on`

**Three layered surface tones** — most depth comes from these, not shadows:
`--bg` (page) → `--bg-surface` (raised cards) → `--bg-card` (innermost panels). In dark mode each step is slightly *lighter*; in light mode the relationships invert (surface is whitest, card is recessed). Different visual logic per theme but always with clear contrast.

**Accent is sage, used sparingly.** `--accent-on` is the foreground color for filled-accent surfaces — white in light mode, near-black in dark mode.

## Typography motif

Four fonts loaded via `next/font/google` in `app/layout.tsx`:

- `--font-heading` Space Grotesk (display)
- `--font-body` DM Sans (paragraphs)
- `--font-mono` JetBrains Mono (filenames, percentages, eyebrows, technical labels)
- `--font-serif` **Instrument Serif italic — only for italic accent words**

**The italic-serif "human voice" motif is page-wide and intentional.** Wherever a sentence resolves with a thought or relief clause (Hero `finally`, HowItWorks `Then it disappears.`, DuplicateSpotlight `One source of truth.`, Pricing `Honest pricing.`, Features Q&A user-question, FinalCTA `Start finding.`), that clause is `font-serif font-normal italic text-accent`. Extend the pattern when adding copy that fits the same role; don't break it.

## File layout

```
app/
  layout.tsx       fonts, ThemeProvider, metadata
  page.tsx         composes landing sections in order
  globals.css      tokens, @theme inline, hero atmosphere CSS
components/
  theme-provider.tsx
  landing/         one file per section, each self-contained
lib/
  utils.ts         only exports cn() = twMerge(clsx(...))
```

Path alias: `@/*` → repo root (see `tsconfig.json`).

Each component in `components/landing/` owns its own data, mockup JSX, and motion variants. They don't share helpers beyond `cn()`. The animation easing tuple `[0.25, 0.1, 0.25, 1]` is duplicated as a local `EASE` constant in each section file — the same convention extends to every `components/dashboard/*.tsx` and `app/dashboard/SignOutButton.tsx`. Keep it consistent if you add new sections or dashboard panels.

## Dashboard (authenticated app)

- **Auth gate** (`app/dashboard/page.tsx`): Server Component, `export const dynamic = "force-dynamic"`. Calls `supabase.auth.getUser()` and `redirect("/")` if unauthenticated, then fetches the initial file list server-side with the session's access token and hands it to `<DashboardShell>` (client) as `initialFiles`. The shell never refetches the initial list — it mutates `files` locally as uploads complete.
- **Two Supabase clients** — never mix:
  - `lib/supabase/client.ts` (`"use client"`, `createBrowserClient`) — for client components and `apiFetch`'s token lookup
  - `lib/supabase/server.ts` (`createServerClient` with `await cookies()`) — for Server Components and route handlers. The `setAll` cookie adapter swallows write errors inside Server Components on the assumption that middleware will refresh the session; there is no middleware yet, so cookie writes from Server Components are best-effort.
- **API helper** (`lib/api.ts`): `apiFetch<T>(path, init?)` attaches `Authorization: Bearer <supabase access token>` and throws on non-2xx. Use this for every client→backend call; do not hand-roll `fetch`.
- **Upload lifecycle** (`useUploadLifecycle` inside `DashboardShell.tsx`): per file →
  1. SHA-256 hash in browser (`lib/sha256.ts`, `crypto.subtle.digest`)
  2. `POST /api/files/upload-url` returns either `{ duplicate: true, file }` (short-circuit) or `{ signedUrl, storagePath, file }`
  3. **XHR** `PUT` to `signedUrl` — XHR, not `fetch`, because `xhr.upload.onprogress` is load-bearing for the upload-tile UI. Don't replace it.
  4. `POST /api/files/commit`
  5. Poll `GET /api/files/:id` every 1500ms up to 5 minutes until `status` is `ready` or `failed`

  In-flight XHRs are tracked in a `Map` and aborted on unmount or explicit cancel.
- **CommandPalette** (`components/dashboard/CommandPalette.tsx`): hits the backend search endpoint and parses `[[h]]…[[/h]]` markers (PostgreSQL `ts_headline` output) to highlight matched terms client-side. Never render the snippet as raw HTML — it's user-influenced.
- **ChatPanel** (`components/dashboard/ChatPanel.tsx`): consumes a streaming `POST /api/chat` response with event types `sources` / `delta` / `done` / `error`, and renders inline `[1]` / `[2,3]` citation chips that scroll to corresponding source cards.
- **Keyboard shortcuts** (registered in `DashboardShell`): ⌘K / Ctrl+K toggles the palette, ⌘J / Ctrl+J toggles chat, `/` opens the palette (suppressed when an `INPUT`/`TEXTAREA` is focused or another sheet is open).
- **Sign-out** (`app/dashboard/SignOutButton.tsx`): calls `supabase.auth.signOut()` then `router.push("/")` and `router.refresh()` to drop the server cache.

## Animation conventions

- Standard easing: `[0.25, 0.1, 0.25, 1]` (sometimes `easeInOut` for ambient loops). No `spring` unless intentional.
- `whileInView={{ once: true, margin: "-10%" | "-15%" }}` for section entrances.
- Buttons: `whileHover={{ scale: 1.02 }}` / `whileTap={{ scale: 0.98 }}`, `transition={{ duration: 0.15, ease: EASE }}`.
- Every animated component checks `useReducedMotion()` and disables transforms / `whileHover` / `whileTap` when set. Color and opacity transitions stay regardless.
- Pricing's billing toggle uses `layoutId="pricing-toggle"` for the sliding pill; price values use `<AnimatePresence mode="popLayout">` keyed by `${plan.id}-${annual ? "y" : "m"}` so the surrounding `$` and `/mo` stay still.

## Hero atmosphere

The hero background is a three-layer composite living in the `.hero-glow` class in `globals.css`:

1. Drifting sage spotlight (animated 40s `ease-in-out infinite`)
2. Static vertical light columns (linear-gradient at 1.2% / 0.72% opacity)
3. Centered ambient sage glow

The drift uses CSS `@property --spotlight-x` / `--spotlight-y` registered as `<percentage>` so the keyframe positions interpolate smoothly. Editing the keyframes without preserving the `@property` declarations breaks the drift. `Hero.tsx` only renders `<div className="hero-glow ..." />` — don't move atmosphere logic into the JSX.

Light mode reduces all opacities by 40% (multiplied by 0.6). `prefers-reduced-motion` drops the drifting layer entirely and keeps the two static layers.

## Known gotchas

- **`lucide-react@1.14.0` packaging bug**: `Github` is in the `.d.ts` declarations but missing from the ESM build. Inline SVG is used in `components/landing/Footer.tsx → GithubMark`. Other icons (Menu, X, ArrowRight, Search, Bell, Check, Moon, Sun, Sparkles, ChevronDown/Right, FileText, Image, Music, Play, Plus, Minus) work fine.
- **Dashboard sidebar icons are hand-rolled SVGs by design.** `components/dashboard/Sidebar.tsx` defines `IconHome`, `IconClock`, etc. inline at stroke 1.5 for visual consistency with the rest of the dashboard chrome — don't swap them for lucide equivalents.
- **next-themes hydration**: any component that reads `resolvedTheme` must gate render behind a `mounted` flag (`useState(false)` + `useEffect(() => setMounted(true), [])`). See the `ThemeToggle` in `Footer.tsx` for the pattern.
- **Async cookies in Next 16**: when wiring Supabase server clients (planned), `const cookieStore = await cookies()` — synchronous access is removed in v16.
- **No external images for product mockups.** Every "screenshot" in the landing page is handcrafted JSX with layered surfaces. Stay within this discipline.

## Design discipline (from AGENTS.md and design brief)

- No purple / blue / pink gradients. No pure black or white backgrounds. Sage accent is the only color.
- Spacing strictly on the 8px scale: 8 / 16 / 24 / 32 / 48 / 64 / 80 / 120.
- Whitespace creates hierarchy, not borders or shadows. Shadows must be extremely subtle.
- Editorial asymmetry where appropriate; avoid boxed startup-template feels.
- Hero headline is 80px max (xl). Section titles 48px max. Body 16–18px at line-height 1.7, weight 300.
