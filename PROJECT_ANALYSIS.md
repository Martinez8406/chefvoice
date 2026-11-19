# ChefVoice — Project Analysis

**Analysis date:** July 3, 2026  
**Scope:** Full read-only review of the codebase (no files modified except this document).

---

## 1. Project Overview

**ChefVoice** (*Inteligentny Asystent Kucharza*) is a hands-free kitchen management web application aimed at professional chefs. It allows users to dictate voice commands that are transcribed and interpreted by Google Gemini AI, which then categorizes the input into structured kitchen notes (to-do tasks, waste records, order shortages, production consumption, and tomorrow's plan).

The app was bootstrapped from **Google AI Studio** (see `README.md` and `metadata.json`) and supports:

- **Voice capture** via the browser microphone (`MediaRecorder` API)
- **AI-powered categorization** using Gemini function calling
- **Multi-language UI** (Polish, English, Ukrainian)
- **Persistent storage** via Supabase (with a localStorage demo fallback)
- **User authentication** via Supabase Auth (or demo mode without credentials)
- **Admin panel** for email whitelist management (UI only, not enforced)
- **Configurable dashboard tabs** stored in localStorage
- **History view** with search and category filters

The application is a **single-page application (SPA)** with no backend server of its own — all logic runs in the browser, with direct calls to Supabase and Gemini APIs.

---

## 2. Folder Structure

```
chefvoice---inteligentny-asystent-kucharza/
├── components/              # React UI components
│   ├── AdminPanel.tsx       # Admin whitelist management
│   ├── Dashboard.tsx        # Main kanban-style note columns
│   ├── Header.tsx           # Top navigation bar
│   ├── HistoryView.tsx      # Searchable note history
│   ├── Login.tsx            # Auth / demo login screen
│   ├── Logo.tsx             # SVG brand logo
│   ├── RecordingOverlay.tsx # Full-screen recording UI
│   └── SettingsPanel.tsx    # Tab configuration UI
├── utils/
│   ├── audioHelpers.ts      # Base64/audio buffer utilities (unused)
│   └── supabase.ts          # Supabase client & diagnostics
├── migrated_prompt_history/ # AI Studio migration artifacts
│   └── prompt_2026-01-28T20_48_39.350Z.json
├── App.tsx                  # Root component — core business logic
├── index.tsx                # React DOM entry point
├── index.html               # HTML shell, Tailwind CDN, import map
├── types.ts                 # TypeScript interfaces & enums
├── translations.ts          # i18n strings (pl, en, ua)
├── vite.config.ts           # Vite build config & env injection
├── tsconfig.json            # TypeScript compiler options
├── package.json             # Dependencies & scripts
├── metadata.json            # AI Studio app metadata
├── .env.example             # Environment variable template
├── .gitignore
└── README.md
```

**Notable absences:**

- No `src/` directory — source files live at the project root
- No `index.css` (referenced in `index.html` but file does not exist)
- No test directory
- No Supabase migrations or SQL schema files
- No CI/CD configuration

---

## 3. Technologies Used

| Category | Technology | Version |
|----------|-----------|---------|
| **Language** | TypeScript | ~5.8.2 |
| **UI Framework** | React | ^19.2.3 |
| **Build Tool** | Vite | ^6.2.0 |
| **Vite Plugin** | @vitejs/plugin-react | ^5.0.0 |
| **Styling** | Tailwind CSS (CDN) | Latest (unpinned) |
| **Font** | Inter (Google Fonts) | — |
| **Database / Auth** | Supabase | ^2.48.1 |
| **AI** | Google Gemini (`@google/genai`) | ^1.38.0 |
| **Runtime APIs** | MediaRecorder, Web Audio API, FileReader | Browser-native |

**Target:** ES2022, bundled as ESM, served on port 3000 in development.

---

## 4. External Libraries

### npm Dependencies (production)

| Package | Purpose |
|---------|---------|
| `react` / `react-dom` | UI rendering |
| `@google/genai` | Gemini API client for audio analysis & function calling |
| `@supabase/supabase-js` | Authentication and PostgreSQL data access |

### npm Dev Dependencies

| Package | Purpose |
|---------|---------|
| `vite` | Dev server and production bundler |
| `@vitejs/plugin-react` | React Fast Refresh & JSX transform |
| `typescript` | Type checking |
| `@types/node` | Node.js type definitions for Vite config |

### CDN / External Resources (via `index.html`)

| Resource | Purpose |
|----------|---------|
| `cdn.tailwindcss.com` | Utility-first CSS framework |
| `fonts.googleapis.com` (Inter) | Typography |
| `esm.sh` import map | Alternate module resolution for AI Studio hosting |

---

## 5. Routing

**There is no client-side router** (no React Router, TanStack Router, etc.).

Navigation is implemented as **conditional rendering** inside `App.tsx` based on boolean flags in `AppState`:

| State Flag | View Rendered |
|------------|---------------|
| `!isAuthenticated` | `<Login />` |
| `isAdminView` | `<AdminPanel />` |
| `isHistoryView` | `<HistoryView />` |
| `isSettingsView` | `<SettingsPanel />` |
| *(default)* | `<Dashboard />` + recording FAB |

View toggling is handled by `Header` button callbacks (`onToggleAdmin`, `onToggleHistory`, `onToggleSettings`, `onGoHome`). Only one secondary view can be active at a time; toggling one disables the others.

**URL paths are never updated** — there is no deep linking, browser back/forward support, or route-based code splitting.

---

## 6. Components and Their Responsibilities

### `App.tsx` (Root / Orchestrator)

The **central god component** (~410 lines). Responsibilities:

- Global state management (`AppState`, `tabs`, `volume`)
- Supabase auth lifecycle (`getSession`, `onAuthStateChange`)
- CRUD operations for kitchen notes (Supabase + localStorage fallback)
- Audio recording (`startRecording`, `stopRecording`, `processAudio`)
- Gemini API integration with function declarations
- Function call dispatch (`handleFunctionCall`)
- View routing via conditional render
- Admin role detection (`admin@chefvoice.com`)

### `Login.tsx`

- Email/password login and registration via Supabase Auth
- Demo mode login (any email, stored in `localStorage`)
- Supabase configuration diagnostics UI (invalid URL, invalid key warnings)
- Language selector (pl / en / ua)

### `Header.tsx`

- Brand logo (click → home/dashboard)
- Navigation: History, Settings, Admin (admin only)
- Language switcher
- Recording status indicator (idle / listening / processing / error)
- Logout button

### `Dashboard.tsx`

- Renders a responsive grid of note columns based on visible `TabConfig` entries
- Sub-components:
  - **`NoteColumn`** — column header, manual note form, note list
  - **`NoteCard`** — individual note display with delete (mark done) action
  - **`TabIcon`** — SVG icons per tab type
- Supports manual note entry per column (content, quantity, reason fields)

### `RecordingOverlay.tsx`

- Full-screen modal during voice recording
- Volume-reactive waveform visualization
- Processing state with loading animation
- Stop & save button
- Hardcoded Polish subtitle text (not i18n)

### `HistoryView.tsx`

- Chronological list of all notes (active + deleted)
- Category filter chips (ALL, ALERT, TOMORROW, WASTE, ORDER)
- Text search across `content` and `metadata.item`
- Note: `PRODUCTION` type is not included in filter chips

### `AdminPanel.tsx`

- Add/remove emails from an in-memory whitelist
- **Not persisted** — whitelist resets on page reload
- **Not enforced** during login

### `SettingsPanel.tsx`

- Configure dashboard tabs: title, icon, color, visibility
- Add custom tabs (ID format: `CUSTOM_{timestamp}`)
- Delete tabs with confirmation
- Persists to `localStorage` key `chefvoice_tabs_config`

### `Logo.tsx`

- SVG logo (fork, knife, microphone motif)
- Configurable size (`sm` / `md` / `lg` / `xl`) and optional text label

---

## 7. State Management

**Pattern:** React `useState` / `useRef` / `useCallback` / `useEffect` — no external state library.

### Global State (`App.tsx`)

| State | Type | Storage | Description |
|-------|------|---------|-------------|
| `state` | `AppState` | Memory | Notes, history, auth, UI flags, language, whitelist |
| `tabs` | `TabConfig[]` | `localStorage` (`chefvoice_tabs_config`) | Dashboard column configuration |
| `volume` | `number` | Memory | Microphone volume level (0–1) |

### `AppState` Interface (`types.ts`)

```typescript
{
  notes: KitchenNote[];        // Active notes (dashboard)
  history: KitchenNote[];      // All notes including deleted
  isRecording: boolean;
  status: 'idle' | 'connecting' | 'listening' | 'processing' | 'error';
  language: Language;          // 'pl' | 'en' | 'ua'
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAdminView: boolean;
  isHistoryView: boolean;
  isSettingsView?: boolean;
  whitelist: string[];       // In-memory only
  currentUserEmail: string | null;
}
```

### Local / Component State

- `Login`: form fields, loading, error, success, register toggle
- `Dashboard.NoteColumn`: manual add form fields
- `HistoryView`: filter category, search query
- `SettingsPanel`: new tab form fields
- `AdminPanel`: new email input

### Refs (non-reactive)

- `mediaRecorderRef`, `audioChunksRef`, `audioContextRef`, `analyserRef`, `animationFrameRef`

**No Context API, Redux, Zustand, or React Query** is used.

---

## 8. API Integrations

### Google Gemini API

- **Client:** browser calls `POST /api/gemini` (no Gemini SDK, no API key)
- **Server:** `@google/genai` (`GoogleGenAI`) inside the Vercel function
- **Model:** `gemini-3.5-flash`
- **Method:** `ai.models.generateContent()` on the server
- **Input:** Base64-encoded audio blob + text prompt `"Przetwórz komendy kucharza."`
- **Config:** System instruction (language-specific from `translations.ts`) + function declarations
- **Output:** Function calls parsed and dispatched to `handleFunctionCall()`
- **API Key:** Server-side only. `/api/gemini` reads `GEMINI_API_KEY`. It is not part of the client bundle.

### Supabase API

- **Client:** `@supabase/supabase-js` (`createClient`)
- **Auth endpoints:**
  - `auth.getSession()` — restore session on load
  - `auth.onAuthStateChange()` — listen for login/logout
  - `auth.signUp()` — registration
  - `auth.signInWithPassword()` — login
  - `auth.signOut()` — logout
  - `auth.getUser()` — get current user for note insertion
- **Database table:** `notes`
  - `select('*').order('timestamp', { ascending: false })` — fetch all notes
  - `insert([{ ...note, user_id }]).select().single()` — create note
  - `delete().eq('id', id)` — delete note

### Browser APIs

- `navigator.mediaDevices.getUserMedia({ audio: true })` — microphone access
- `MediaRecorder` — audio capture
- `AudioContext` + `AnalyserNode` — volume visualization
- `FileReader.readAsDataURL()` — audio to base64 conversion
- `crypto.randomUUID()` — note ID generation
- `localStorage` — demo mode persistence

---

## 9. Supabase Integration

### Configuration (`utils/supabase.ts`)

| Env Variable | Purpose |
|-------------|---------|
| `SUPABASE_URL` | Project URL (cleaned to origin only) |
| `SUPABASE_ANON_KEY` | Public anonymous JWT key |

**Detection logic:**

- `isSupabaseConfigured` = URL and key present AND URL does not contain `"placeholder"`
- If not configured → demo mode with localStorage fallback
- Placeholder client created when not configured to avoid library init errors

### Diagnostics (`getSupabaseDiagnostics()`)

Checks for common misconfiguration:

- URL pointing to the app itself (AI Studio / Cloud Run)
- Invalid domain (not `*.supabase.co`, `*.supabase.in`, or localhost)
- Anon key not starting with `eyJ` (JWT format)

Displayed as warning banners on the login screen.

### Expected Database Schema (inferred, not in repo)

```sql
-- Inferred from App.tsx usage
CREATE TABLE notes (
  id          UUID PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id),
  type        TEXT NOT NULL,       -- 'ALERT' | 'WASTE' | 'ORDER' | 'PRODUCTION' | 'TOMORROW' | custom
  content     TEXT NOT NULL,
  timestamp   TIMESTAMPTZ NOT NULL,
  metadata    JSONB                -- { severity, quantity, item, reason }
);
```

### Gaps

- No SQL migration files in the repository
- No Row Level Security (RLS) policies defined in code
- Notes are fetched without user filtering (`select('*')` — relies on RLS or returns all rows)
- Whitelist is not stored in Supabase
- No real-time subscriptions (`supabase.channel()`)
- No Supabase Edge Functions for server-side AI processing

---

## 10. Gemini / OpenAI Integration

### Gemini (Active)

**Flow:**

```
User speaks → MediaRecorder captures audio → Blob
  → FileReader converts to base64
  → GoogleGenAI.generateContent({
       model: 'gemini-3.5-flash',
       contents: [{ parts: [audio, text prompt] }],
       config: { systemInstruction, tools: [functionDeclarations] }
     })
  → response.functionCalls[]
  → handleFunctionCall(name, args)
  → addNote() → Supabase / localStorage
```

**Function declarations (5 tools):**

| Function | Maps to NoteType | Purpose |
|----------|-----------------|---------|
| `createAlert` | `ALERT` | To-do / urgent team messages |
| `recordWaste` | `WASTE` | Food waste / spoilage |
| `addToOrderList` | `ORDER` | Shopping / shortage list |
| `addToProductionPlan` | `PRODUCTION` | Consumption / usage tracking |
| `addToTomorrowPlan` | `TOMORROW` | Next-day / next-shift tasks |

**System instructions** are language-specific (most detailed in Polish) and instruct the model to:
- Never ask questions
- Call multiple functions for multi-item utterances
- Distinguish "now" vs "tomorrow" tasks

### OpenAI (Not Present)

**No OpenAI integration exists** in this codebase. There are no references to `openai`, GPT models, or Whisper. All AI functionality is exclusively handled by Google Gemini via `@google/genai`.

The `metadata.json` description mentions "Gemini Live" but the current implementation uses **batch audio processing** (`generateContent`), not the Gemini Live streaming API. The `audioHelpers.ts` utilities (`encode`, `decode`, `decodeAudioData`) are remnants of an earlier Live/streaming approach and are **no longer imported** anywhere.

---

## 11. Potential Issues

### Security

| Issue | Severity | Details |
|-------|----------|---------|
| **API key in client bundle** | Fixed | Gemini calls go through `/api/gemini`. `GEMINI_API_KEY` stays on the server. A logged-in Supabase session is required when Supabase is configured. |
| **Supabase anon key in client** | Expected | Standard for SupLS apps, but requires proper RLS policies (not in repo) |
| **Hardcoded admin email** | High | `admin@chefvoice.com` — trivial to impersonate in demo mode |
| **Demo mode bypasses auth** | High | Any email grants full access when Supabase is not configured |
| **No whitelist enforcement** | Medium | Admin panel manages whitelist but login never checks it |
| **Notes fetched without user filter** | Medium | `select('*')` may expose all users' notes without RLS |

### Functionality

| Issue | Severity | Details |
|-------|----------|---------|
| **Custom tabs incompatible with AI** | High | User-created tabs (`CUSTOM_*`) have no Gemini function mapping — voice commands cannot populate them |
| **PRODUCTION tab hidden by default** | Medium | `addToProductionPlan` function exists but PRODUCTION is not in default tab config |
| **History not updated on delete** | Medium | `deleteNote` removes from `notes` but not from `history` |
| **Whitelist not persisted** | Medium | Admin whitelist resets on every page reload |
| **`gemini-3.5-flash` model name** | Medium | May not be a valid/current Gemini model identifier — could cause API errors |
| **Missing `index.css`** | Low | Referenced in `index.html` but file does not exist (404 in browser) |
| **`audioHelpers.ts` dead code** | Low | Never imported in current codebase |
| **Hardcoded Polish in RecordingOverlay** | Low | Subtitle strings not using `translations.ts` |
| **Import map vs npm conflict** | Low | `index.html` has esm.sh import map that may conflict with Vite bundling |
| **Tailwind via CDN** | Low | Not suitable for production (no purging, external dependency, FOUC risk) |

### Data Integrity

| Issue | Severity | Details |
|-------|----------|---------|
| **Dual-write on delete** | Medium | Deletes from Supabase AND always updates localStorage, even in Supabase mode |
| **No optimistic rollback** | Low | Failed Supabase insert falls back to local without user notification |
| **No data validation** | Low | Gemini function args passed directly to `addNote` without schema validation |

---

## 12. Suggested Improvements

### High Priority

1. **Move Gemini API calls to a backend** (Supabase Edge Function or dedicated server) to protect the API key
2. **Add Supabase RLS policies** and filter notes by `user_id` (or `kitchen_id` for multi-tenant)
3. **Persist and enforce the email whitelist** in Supabase (e.g., `allowed_users` table checked on login)
4. **Replace hardcoded admin detection** with Supabase user roles or a `profiles.role` column
5. **Add React Router** for proper URL-based navigation and deep linking

### Medium Priority

6. **Extract business logic from `App.tsx`** into custom hooks (`useAuth`, `useNotes`, `useRecording`, `useGemini`)
7. **Add PRODUCTION to default tabs** or remove the unused function
8. **Map custom tabs to Gemini functions** or restrict custom tabs to manual entry only
9. **Install Tailwind as a PostCSS plugin** instead of CDN for production builds
10. **Add Supabase real-time subscriptions** for multi-device sync in shared kitchens
11. **Internationalize RecordingOverlay** hardcoded strings
12. **Add error toast/notification system** for failed API calls

### Low Priority

13. Remove dead code (`audioHelpers.ts` or re-integrate for Live API)
14. Add `index.css` or remove the reference
15. Remove `migrated_prompt_history/` from production builds
16. Add unit tests for `handleFunctionCall`, `getTabTitle`, Supabase diagnostics
17. Add loading skeletons for initial data fetch
18. Support PWA / offline mode for demo use

---

## 13. Recommended Folder Structure for Future Development

```
src/
├── app/
│   ├── App.tsx                    # Thin root — providers + router outlet
│   └── routes.tsx                 # Route definitions
├── components/
│   ├── ui/                        # Reusable primitives (Button, Input, Card)
│   ├── layout/
│   │   ├── Header.tsx
│   │   └── Logo.tsx
│   ├── dashboard/
│   │   ├── Dashboard.tsx
│   │   ├── NoteColumn.tsx
│   │   └── NoteCard.tsx
│   ├── recording/
│   │   └── RecordingOverlay.tsx
│   ├── auth/
│   │   └── Login.tsx
│   ├── admin/
│   │   └── AdminPanel.tsx
│   ├── history/
│   │   └── HistoryView.tsx
│   └── settings/
│       └── SettingsPanel.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useNotes.ts
│   ├── useRecording.ts
│   └── useTabs.ts
├── services/
│   ├── gemini.ts                  # AI client (or proxy to edge function)
│   ├── notes.ts                   # Supabase CRUD for notes
│   └── auth.ts                    # Supabase auth wrappers
├── lib/
│   └── supabase.ts                # Client initialization
├── types/
│   ├── note.ts
│   ├── app.ts
│   └── tab.ts
├── i18n/
│   ├── translations.ts
│   └── index.ts
├── constants/
│   ├── functions.ts               # Gemini function declarations
│   └── config.ts                  # App-wide constants
├── styles/
│   └── index.css                  # Tailwind directives + custom styles
├── assets/                        # Static images, icons
└── main.tsx                       # Entry point

supabase/
├── migrations/                    # SQL schema + RLS policies
│   ├── 001_create_notes.sql
│   ├── 002_create_profiles.sql
│   └── 003_rls_policies.sql
└── functions/
    └── process-audio/             # Edge function for Gemini calls
        └── index.ts

tests/
├── unit/
│   ├── handleFunctionCall.test.ts
│   └── getTabTitle.test.ts
└── integration/
    └── notes.test.ts
```

---

## 14. Technical Debt

| Item | Description | Impact |
|------|-------------|--------|
| **God component (`App.tsx`)** | ~410 lines mixing auth, CRUD, audio, AI, and routing | Hard to test, maintain, and extend |
| **No router** | View state managed by boolean flags | No deep links, no browser history |
| **Client-side API keys** | Gemini key baked into JS bundle | Security risk, key abuse potential |
| **No database schema in repo** | Supabase table structure only inferred from code | Onboarding friction, no version control for DB |
| **No RLS policies** | Data access security undefined in codebase | Multi-user data leakage risk |
| **Incomplete admin feature** | Whitelist UI exists but is non-functional | Misleading UX for admins |
| **Legacy audio helpers** | `audioHelpers.ts` from earlier Gemini Live iteration | Dead code clutter |
| **AI Studio artifacts** | `migrated_prompt_history/`, import map in HTML | Confusing for developers, not needed for Vite builds |
| **CDN Tailwind** | Not integrated into build pipeline | Production performance and reliability issues |
| **Inconsistent i18n** | RecordingOverlay has hardcoded Polish strings | Broken UX for en/ua users |
| **No error boundaries** | Unhandled React errors crash the entire app | Poor resilience |
| **No tests** | Zero test coverage | Regression risk on every change |
| **Type looseness** | `handleFunctionCall` uses `args: any`, `metadata: any` | Runtime errors possible from malformed AI responses |
| **Duplicate icon components** | SVG icons defined separately in Dashboard and HistoryView | Maintenance duplication |

---

## 15. Overall Architecture Diagram

```mermaid
flowchart TB
    subgraph Browser["Browser (Client SPA)"]
        direction TB
        INDEX["index.tsx"] --> APP["App.tsx<br/>(State + Logic Hub)"]

        APP --> LOGIN["Login"]
        APP --> HEADER["Header"]
        APP --> DASH["Dashboard"]
        APP --> HIST["HistoryView"]
        APP --> ADMIN["AdminPanel"]
        APP --> SETTINGS["SettingsPanel"]
        APP --> REC["RecordingOverlay"]

        APP --> MR["MediaRecorder<br/>+ AudioContext"]
        APP --> LS["localStorage<br/>(demo fallback + tabs)"]
    end

    subgraph External["External Services"]
        GEMINI["Google Gemini API<br/>gemini-3.5-flash<br/>Function Calling"]
        SUPA_AUTH["Supabase Auth<br/>signUp / signIn / signOut"]
        SUPA_DB["Supabase PostgreSQL<br/>notes table"]
    end

    MR -->|"audio blob → base64"| APP
    APP -->|"POST /api/gemini"| GEMINI
    GEMINI -->|"transcript / functionCalls[]"| APP

    LOGIN -->|"email + password"| SUPA_AUTH
    APP -->|"getSession / onAuthStateChange"| SUPA_AUTH

    APP -->|"SELECT / INSERT / DELETE"| SUPA_DB

    style APP fill:#4f46e5,color:#fff
    style GEMINI fill:#4285f4,color:#fff
    style SUPA_AUTH fill:#3ecf8e,color:#000
    style SUPA_DB fill:#3ecf8e,color:#000
    style LS fill:#f59e0b,color:#000
```

### Data Flow: Voice Command → Note

```mermaid
sequenceDiagram
    actor Chef as Chef (User)
    participant UI as RecordingOverlay
    participant App as App.tsx
    participant Mic as MediaRecorder
    participant AI as Gemini API
    participant DB as Supabase / localStorage

    Chef->>UI: Tap record button
    App->>Mic: getUserMedia + start()
    Mic-->>App: audio chunks
    Chef->>UI: Tap stop
    Mic-->>App: audio Blob
    App->>App: Blob → base64 (FileReader)
    App->>AI: generateContent(audio, systemInstruction, tools)
    AI-->>App: functionCalls [{name, args}]
    loop Each function call
        App->>App: handleFunctionCall(name, args)
        App->>DB: addNote(type, content, metadata)
    end
    App->>UI: status = idle
    App->>DASH: Re-render with new notes
```

### Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Login
    participant App
    participant Supa as Supabase Auth
    participant LS as localStorage

    alt Supabase configured
        User->>Login: email + password
        Login->>Supa: signInWithPassword()
        Supa-->>App: onAuthStateChange(session)
        App->>App: handleAuthSuccess(email, userId)
        App->>Supa: SELECT * FROM notes
    else Demo mode
        User->>Login: any email
        Login->>LS: set chefvoice_demo_user
        Login->>App: onDemoLogin(email)
        App->>LS: get chefvoice_local_notes
    end
```

---

## Summary

ChefVoice is a **functional prototype** of a voice-driven kitchen assistant built as a React SPA with Gemini AI and optional Supabase backend. The core voice-to-note pipeline works end-to-end, but the project carries significant technical debt typical of AI Studio exports: a monolithic root component, client-exposed API keys, incomplete admin/auth features, and no database schema or tests in the repository. The recommended next steps are securing the AI pipeline behind a server, formalizing the Supabase schema with RLS, and restructuring the codebase for maintainability as it moves toward a commercial SaaS product.
