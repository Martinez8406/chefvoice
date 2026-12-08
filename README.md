# ChefVoice

ChefVoice is a voice kitchen notebook. A cook records a short note; the app sends the audio to its own server, and Google Gemini transcribes it and files it on a kitchen board. The Gemini API key is read only on the server. The browser calls `/api/gemini` and never receives the key.

Built by Marcin Koniuszko with AI-assisted development.

## Live app

[https://chefvoice-rouge.vercel.app](https://chefvoice-rouge.vercel.app)

That hostname is a production domain on the Vercel project for this repository.

## Features

- Record from the microphone. While recording, the screen shows a live level meter.
- Transcribe the clip with Gemini (`gemini-3.5-flash`) and turn the transcript into notes.
- File a spoken note as a to-do, a note for tomorrow, waste, or a shortage. The same step can record consumption, or write to a custom column when the cook names that column.
- Open a board whose default columns are To do, For tomorrow, Waste, and Shortages. Add, edit, and delete notes by hand on each column.
- Review past notes in History, with search and filters for those default categories.
- Switch the interface among Polish, English, and Ukrainian. After a note is saved, Gemini fills in the other two languages.
- Add custom columns (name, icon, color, and whether the column is shown). Column settings stay in the browser.
- Sign in or sign up with email and password through Supabase when `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set. Notes are then loaded and saved in Supabase.
- Run without Supabase in a local demo: any email opens the board, and notes stay in `localStorage` on that device.

## Tech stack

- React 19 and TypeScript
- Vite 6
- Tailwind CSS, loaded from `index.html`
- Google Gemini through `@google/genai`, called from `server/gemini.ts`
- Supabase (`@supabase/supabase-js`) for authentication and note storage when it is configured
- A Vercel serverless function, `api/gemini.ts`, which uses the same handler. The Vite dev server serves `/api/gemini` locally.

## Run locally

You need Node.js and npm, and a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). A Supabase project is optional.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example env file and fill in your own values. The example lists names only.

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Role |
   | --- | --- |
   | `GEMINI_API_KEY` | Server only. `/api/gemini` reads it from the environment. Leave it without a `VITE_` prefix so Vite keeps it out of the public JavaScript bundle. |
   | `SUPABASE_URL` | Public Supabase project URL, available to the browser. |
   | `SUPABASE_ANON_KEY` | Public Supabase anon key. It is meant to ship in the browser. |

3. Start the dev server on port 3000:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

Other scripts:

- `npm test` checks the Gemini request handler, including that frontend source does not reference the API key.
- `npm run build` writes the production client build to `dist/`.
- `npm run preview` serves that build.

## Deploy

This app deploys on Vercel. Set `GEMINI_API_KEY` as a server environment variable. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` as well when you want accounts and shared notes. Redeploy after changing them.

## Secrets

Keep real keys in `.env.local` or in the host environment. `.gitignore` ignores `.env*` files other than `.env.example`, `*.bak` backups such as `.env.local.bak`, and build output (`dist`, `dist-ssr`, `dist-tests`, and `build`). Commit `.env.example` with empty values only.
