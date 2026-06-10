# Arkive Frontend

Arkive is a personal file store you can search by meaning and ask questions about. This repository is the web app: a marketing landing page at `/` and the application itself at `/dashboard`, where you upload files, find them by what they say, organize them into collections, and chat with them.

The app is a client for [`arkive-backend`](../arkive-backend), which needs to be running for the dashboard to work. Both connect to the same Supabase project for authentication. If you are deploying rather than developing, see [`DEPLOYMENT.md`](../DEPLOYMENT.md) in the repository root.

## Features

- Drag-and-drop uploads with a real progress bar. Files are hashed in the browser first, so duplicates are caught before anything is uploaded.
- Semantic search from a command palette, opened with Cmd/Ctrl+K, with matched terms highlighted in the results.
- Chat over your files with answers that stream in and citation chips that scroll to the source they came from.
- Collections and nested folders, both the ones Arkive creates automatically and ones you make yourself.
- Inline previews for PDFs, images, audio, video, and text.
- Recent, shared, and trash views, with restore and permanent delete.
- Public share links that open without an account.
- Light and dark themes, dark by default.

## Architecture

This is a Next.js App Router project. The split between server and client components matters here, so it is worth understanding how data flows.

**The auth gate.** The `/dashboard` layout is a server component. It checks the Supabase session and redirects to the landing page if you are signed out. If you are signed in, it fetches your initial files, collections, and suggestions on the server and passes them to a client shell, which owns the interactive state from there on.

**Two Supabase clients.** There is a browser client (`lib/supabase/client.ts`) used by client components and by the API helper, and a server client (`lib/supabase/server.ts`) used by server components and route handlers, which reads cookies. They are not interchangeable; use the one that matches the context.

**Talking to the backend.** All calls go through `apiFetch` (`lib/api.ts`) on the client or `serverApiFetch` (`lib/server-api.ts`) on the server. Both attach the Supabase access token as a Bearer header and throw on a non-2xx response, so individual components do not hand-roll `fetch` or worry about auth headers.

**The upload lifecycle.** Each file goes through the same sequence:

1. It is hashed with SHA-256 in the browser so a duplicate can be detected up front.
2. The app requests a signed upload URL from the backend.
3. The bytes are uploaded straight to storage with an `XMLHttpRequest`, which is what drives the live progress bar.
4. The app commits the upload, then polls the file until processing finishes.

**Search and chat.** The command palette calls the search endpoint and renders the highlighted snippets as styled text, never as raw HTML, since the content is user-influenced. The chat view consumes the backend's newline-delimited stream, appending text as it arrives and rendering numbered citations that link back to the matching source card.

**Theming.** Colors are defined as CSS variables in `app/globals.css` and bridged to Tailwind v4 utilities, with a dark-mode override toggled by a class on `<html>` via next-themes. There is no `tailwind.config.js`; Tailwind v4 is configured in CSS.

## Tech stack

- Next.js 16 (App Router, Turbopack) and React 19.
- TypeScript in strict mode.
- Tailwind CSS v4, configured through CSS rather than a JS config file.
- Framer Motion for animation and next-themes for light/dark.
- Supabase for authentication and signed storage URLs.
- Node.js 22.

## Getting started

You will need Node.js 22 and a running instance of [`arkive-backend`](../arkive-backend).

```bash
npm install
cp .env.local.example .env.local   # then fill in the values below
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with Google to reach the dashboard.

## Environment variables

Every variable is prefixed with `NEXT_PUBLIC_` because both the Supabase client and the API helper run in the browser.

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon (public) key |
| `NEXT_PUBLIC_API_URL` | yes | Backend base URL. Defaults to `http://localhost:4000` |

## Routes

| Route | Description |
|---|---|
| `/` | Landing page |
| `/auth/callback` | Supabase OAuth code exchange |
| `/dashboard` | Home: search, suggestions, and the file browser |
| `/dashboard/recent` | Recently opened files |
| `/dashboard/collections` | Collections grid |
| `/dashboard/collections/[id]` | A single collection, with nested folders and breadcrumb |
| `/dashboard/shared` | Files that have active share links |
| `/dashboard/trash` | Deleted files, with restore and purge |
| `/dashboard/settings` | Account and storage usage |
| `/dashboard/ask` and `/dashboard/ask/[chatId]` | Chat over your files |
| `/share/[token]` | Public, signed-out preview of a shared file |

## Project structure

```
app/
  layout.tsx              Fonts, theme provider, metadata
  page.tsx                Landing page (composes the sections below)
  globals.css             Design tokens, Tailwind theme, hero background
  auth/callback/          Supabase OAuth code exchange
  dashboard/              The authenticated app (workspace views + ask)
  share/[token]/          Public file preview
components/
  landing/                One file per landing-page section
  dashboard/              Sidebar, command palette, chat, uploads, file views, dialogs
  theme-provider.tsx
lib/
  api.ts                  apiFetch and the client-side backend calls
  server-api.ts           serverApiFetch for server components
  supabase/               Browser and server Supabase clients
  sha256.ts               Browser-side content hashing
  chat-stream.ts          Parser for the streamed chat response
  utils.ts                The cn() class-name helper
```

The path alias `@/*` points at the repository root (see `tsconfig.json`).

## Scripts

```bash
npm run dev      # dev server with Turbopack
npm run build    # production build
npm start        # serve the production build
npm run lint     # run ESLint
```

There is no test suite configured.

## Deployment

The frontend is set up to run on Vercel and the backend on Render, both pointing at the same Supabase project. Full instructions are in [`DEPLOYMENT.md`](../DEPLOYMENT.md).
