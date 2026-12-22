# Arkive Frontend

Arkive is a personal file workspace. Search inside screenshots and documents, organize uploads into collections, and ask Atlas questions with citations. This repository contains the landing page and signed-in app. The [Arkive backend](https://github.com/SaiTeja-2101/arkive-backend) handles the API and file processing.

![Arkive landing page in dark mode with a floating navigation bar and coastal illustration](docs/images/landing.webp)

## What you can do

- Upload files and follow transfer and processing progress after a refresh.
- Search by filename, text, or meaning. Filter by file type, collection, and upload date, then save a view.
- Preview PDFs, DOCX files, spreadsheets, images, text, and supported media. Copy the text Arkive reads from a screenshot.
- Ask Atlas about your files and open citations at the relevant page of a supported PDF.
- Review suggested filenames, organize collections, and create share links you can revoke.

## Screenshots

The workspace captures use sample files.

| Search and preview | Atlas PDF citation |
| --- | --- |
| ![Search finds a phrase inside a screenshot and opens the preview](public/landing/preview-light.webp) | ![Atlas shows a cited answer and opens page two of the source PDF](public/landing/source-light.webp) |

## Architecture

```mermaid
flowchart LR
    Browser["Browser"] --> Web["Next.js web app"]
    Browser --> Auth["Supabase Auth"]
    Web --> API["Express API"]
    Browser -->|"File bytes via a signed URL"| Storage["Private Supabase Storage"]
    API --> Postgres["Postgres and pg-boss"]
    API --> Storage
```

Next.js renders the initial dashboard after checking the Supabase session. React handles uploads, search filters, previews, and streamed Atlas answers. Both browser and server requests to the API carry the signed-in user's Supabase access token. The browser sends file bytes directly to Storage and calls the API to confirm the upload.

**Stack** · Next.js 16, React 19, TypeScript, Tailwind CSS v4, Supabase Auth, and Node.js 22.

## Run locally

Start the [backend](https://github.com/SaiTeja-2101/arkive-backend#run-locally) first. Both apps must use the same development or staging Supabase project with Google sign-in enabled.

```bash
git clone https://github.com/SaiTeja-2101/arkive-frontend.git
cd arkive-frontend
npm ci
cp .env.local.example .env.local
```

On PowerShell, use `Copy-Item .env.local.example .env.local` for the copy step.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key. The variable keeps its original name. |
| `NEXT_PUBLIC_API_URL` | Backend URL, for example `http://localhost:4000` |

Use public values in variables prefixed with `NEXT_PUBLIC_`. Keep the database password, service key, and AI tokens on the backend. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

Add `http://localhost:3000/auth/callback` to the Supabase redirect allow list, then run `npm run dev`. Open [localhost:3000](http://localhost:3000) to try the landing page or sign in.

## Project layout

| Path | Purpose |
| --- | --- |
| `app/` | Landing page, OAuth callback, dashboard routes, and public shares |
| `components/landing/` | Landing page navigation and guided demo |
| `components/dashboard/` | Search, upload, preview, Atlas, and library views |
| `lib/` | API clients, Supabase session helpers, and upload lifecycle |

Run `npm run lint` to lint, `npm run build` for the production build, and `npm start` to serve that build locally.

## Deploy to Vercel

1. Import this repository and select Next.js with Node.js 22. Use the repository root.
2. Set the three frontend variables for the Production environment. Point the API URL at the deployed HTTPS backend. Redeploy after changing public variables. [Vercel environment variables](https://vercel.com/docs/environment-variables)
3. In Supabase, set the Site URL to the production frontend URL and allow its exact `/auth/callback` URL. In Google Cloud, use Supabase's callback URL as the OAuth client's redirect URI. [Google sign-in setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
4. With a fresh browser session, sign in through the live URL and test upload, search, preview, and share. Open the share signed out and confirm revocation blocks new opens. See the [backend deployment checklist](https://github.com/SaiTeja-2101/arkive-backend#deploy-to-render) for service and database setup.
