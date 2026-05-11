# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Marketing landing page for **Arkive**, an AI-powered cloud storage product with semantic search. Single-page Next.js App Router site at `app/page.tsx`. Supabase auth (Google OAuth) is wired via `@supabase/ssr` — `/dashboard` is a session-gated route that fetches `/api/me` from an external Express + Drizzle backend (`NEXT_PUBLIC_API_URL`, defaults to `http://localhost:4000`). The backend lives outside this repo; if it's down, the dashboard renders the error inline rather than failing.

## Commands

| Task | Command |
|---|---|
| Dev server (Turbopack) | `npm run dev` |
| Production build | `npm run build` |
| Run prod build | `npm run start` |
| Lint | `npm run lint` |

No test suite is configured.

`next lint` was removed in Next 16; `npm run lint` invokes `eslint` directly via the flat config in `eslint.config.mjs`.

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
  layout.tsx              fonts, ThemeProvider, metadata
  page.tsx                composes landing sections in order
  globals.css             tokens, @theme inline, hero atmosphere CSS
  auth/callback/route.ts  OAuth callback handler
  dashboard/              session-gated; calls external /api/me
components/
  theme-provider.tsx
  landing/                one file per section, each self-contained
lib/
  utils.ts                only exports cn() = twMerge(clsx(...))
  supabase/               client.ts (browser) + server.ts (RSC, async cookies)
```

Path alias: `@/*` → repo root (see `tsconfig.json`).

Each component in `components/landing/` owns its own data, mockup JSX, and motion variants. They don't share helpers beyond `cn()`. The animation easing tuple `[0.25, 0.1, 0.25, 1]` is duplicated as a local `EASE` constant in each section file — keep it consistent if you add new sections.

## Animation conventions

- Standard easing: `[0.25, 0.1, 0.25, 1]` (sometimes `easeInOut` for ambient loops). No `spring` unless intentional.
- `whileInView={{ once: true, margin: "-10%" | "-15%" }}` for section entrances.
- Buttons: `whileHover={{ scale: 1.02 }}` / `whileTap={{ scale: 0.98 }}`, `transition={{ duration: 0.15, ease: EASE }}`.
- Primary CTA buttons (Navbar "Get started free", FinalCTA): `whileHover={{ y: -1 }}`, `whileTap={{ y: 0, scale: 0.985 }}`, paired with a hover shadow swap. The older `scale: 1.02/0.98` pattern is still fine for plan-card CTAs and inline links.
- Every animated component checks `useReducedMotion()` and disables transforms / `whileHover` / `whileTap` when set. Color and opacity transitions stay regardless.
- Pricing's billing toggle uses `layoutId="pricing-toggle"` for the sliding pill; price values use `<AnimatePresence mode="popLayout">` keyed by `${plan.id}-${annual ? "y" : "m"}` so the surrounding `$` and `/mo` stay still.

## Hero atmosphere

`.hero-glow` in `globals.css` is the cinematic backdrop, structured as a base layer plus two ray pseudo-elements:

1. **Base** — `var(--bg)` plus a centered sage radial (`1000×700 at 50% 28%`).
2. **`::before`** — broader, softer left ray. `linear-gradient(102deg, ...)` with `--heading`-mixed stops; `hero-ray-a` keyframes (28s) handle opacity breathing and sub-pixel `translate3d` drift.
3. **`::after`** — narrower, more focused right ray at `112deg`; `hero-ray-b` keyframes (34s) intentionally desynchronized from `-a` so the rays never align.

Light vs dark: the light-mode `.hero-glow::before/::after` use lower `--heading` percentages (rays read as faint architectural shadow on bright bg); `.dark .hero-glow::before/::after` override with higher percentages so the same composition reads as luminous beams. `prefers-reduced-motion` holds both rays at a calm mid-state via `animation: none`.

`Hero.tsx` only renders `<div className="hero-glow ..." />`. Atmosphere logic stays in CSS — don't move ray gradients into JSX or framer-motion.

## Known gotchas

- **`lucide-react@1.14.0` packaging bug**: `Github` is in the `.d.ts` declarations but missing from the ESM build. Inline SVG is used in `components/landing/Footer.tsx → GithubMark`. Other icons (Menu, X, ArrowRight, Search, Bell, Check, Moon, Sun, Sparkles, ChevronDown/Right, FileText, Image, Music, Play, Plus, Minus) work fine.
- **next-themes hydration**: any component that reads `resolvedTheme` must gate render behind a `mounted` flag (`useState(false)` + `useEffect(() => setMounted(true), [])`). See the `ThemeToggle` in `Footer.tsx` for the pattern.
- **Async cookies in Next 16**: when wiring Supabase server clients (planned), `const cookieStore = await cookies()` — synchronous access is removed in v16.
- **No external images for product mockups.** Every "screenshot" in the landing page is handcrafted JSX with layered surfaces. Stay within this discipline.
- **Brand wordmark is `ARK / IVE`, not "Arkive"**: both `Navbar.tsx` and `Footer.tsx` render the wordmark as two spans — `font-black text-heading` on `ARK`, `font-extralight text-heading/50` on `IVE`. The weight + opacity contrast IS the brand. If you add another surface that needs the wordmark, copy this two-zone pattern; don't fall back to lowercase or a single-weight string.
- **Inter-section atmospheric bridges** (Pricing → FinalCTA pattern): when one dark section flows into another, the trailing section gets a bottom-anchored sage radial (`70% 100% at 50% 100%`, ~2.5% accent) and the receiving section uses a wide multi-stop radial (`120% 100% at 50% 50%` ramping `6% → 2.5% → 1% → transparent`) so the gradient is non-zero at both edges. This eliminates the "glow band" seam that single-stop radials produce.

## Design discipline (from AGENTS.md and design brief)

- No purple / blue / pink gradients. No pure black or white backgrounds. Sage accent is the only color.
- Spacing strictly on the 8px scale: 8 / 16 / 24 / 32 / 48 / 64 / 80 / 120.
- Whitespace creates hierarchy, not borders or shadows. Shadows must be extremely subtle.
- Editorial asymmetry where appropriate; avoid boxed startup-template feels.
- Hero headline is 80px max (xl). Section titles 48px max. Body 16–18px at line-height 1.7, weight 300.
