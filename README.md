<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/09d50cad-6e7e-4da7-a12a-61d7ce74d94b

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create `.env.local` (never commit it). Set `GEMINI_API_KEY` for the server, plus `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the browser. Do not prefix the Gemini key with `VITE_` — Vite would publish it in the JavaScript bundle.
3. Run the app:
   `npm run dev`

Voice transcription, note categorization, and translation go through `/api/gemini`. The browser never receives the Gemini key. On Vercel, set `GEMINI_API_KEY` as a server environment variable and redeploy.
