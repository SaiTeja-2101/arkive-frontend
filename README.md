# Arkive Frontend

The web app for Arkive, a personal file store you can search and talk to. There's a landing page at `/` and the actual app at `/dashboard`, where you upload files, find them by meaning, sort them into collections, and ask questions answered from your own documents.

The API and background workers live in [`arkive-backend`](../arkive-backend), which this app needs running. For production setup, see [`DEPLOYMENT.md`](../DEPLOYMENT.md).

## Features

- Drag-and-drop uploads with a real progress bar and duplicate detection.
- Semantic search from a command palette (Cmd/Ctrl+K).
- Chat over your files with streamed answers and citations that jump to the source.
- Collections and nested folders, both automatic and ones you make yourself.
- Previews for PDFs, images, audio, video, and text.
- Trash, recent, and shared views, plus public share links anyone can open.
- Light and dark themes.

## Built with

Next.js 16 (App Router) and React 19, written in TypeScript. Styling is Tailwind CSS v4, animation is Framer Motion, and auth runs through Supabase.

## Getting started

You'll need Node 22 and the backend running (see [`arkive-backend`](../arkive-backend)).

```bash
npm install
cp .env.local.example .env.local   # then fill it in
npm run dev
```

The `.env.local` needs three values, all listed in `.env.local.example`: your Supabase URL and anon key, and the backend's URL (`NEXT_PUBLIC_API_URL`, defaults to `http://localhost:4000`).

Open [http://localhost:3000](http://localhost:3000) and sign in with Google to reach the dashboard.

## Scripts

- `npm run dev` - dev server
- `npm run build` - production build
- `npm start` - serve the production build
- `npm run lint` - run ESLint
