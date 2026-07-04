# ChefVoice — Architecture Reference

**Document purpose:** Describe how the current codebase is structured and how data flows through it.  
**Scope:** Read-only analysis — no behavior changes implied.

---

## 1. Component Tree

The application is a single-page React app with no router. `App.tsx` is the root orchestrator; all views are conditionally rendered children.

```
index.tsx
└── React.StrictMode
    └── App.tsx                          ← root state owner & business logic
        │
        ├── [unauthenticated]
        │   └── Login.tsx
        │       └── Logo.tsx
        │
        └── [authenticated]
            ├── Demo banner (inline div, when !isSupabaseConfigured)
            ├── Header.tsx
            │   └── Logo.tsx
            │
            ├── <main> — exactly one active view:
            │   ├── AdminPanel.tsx          (isAdminView)
            │   ├── HistoryView.tsx         (isHistoryView)
            │   ├── SettingsPanel.tsx       (isSettingsView)
            │   └── Dashboard.tsx           (default)
            │       └── NoteColumn × N      (one per visible tab)
            │           ├── TabIcon         (inline)
            │           └── NoteCard × M      (one per note in column)
            │
            ├── Record FAB (inline button)  (dashboard view only, !isRecording)
            └── RecordingOverlay.tsx        (isRecording)
```

### Internal sub-components (not exported)

| Parent | Sub-component | Role |
|--------|---------------|------|
| `Dashboard.tsx` | `NoteColumn` | Single kanban column with header, manual-add form, note list |
| `Dashboard.tsx` | `NoteCard` | Individual note card with delete action |
| `Dashboard.tsx` | `TabIcon` + icon SVGs | Column header icons (`TodoIcon`, `WasteIcon`, etc.) |
| `HistoryView.tsx` | Icon SVGs | Category icons in history rows (duplicated from Dashboard) |

### View selection logic (`App.tsx`)

```
!isAuthenticated          → Login
isAdminView               → AdminPanel
isHistoryView             → HistoryView
isSettingsView            → SettingsPanel
(default)                 → Dashboard + Record FAB
isRecording (overlay)     → RecordingOverlay (on top of any authenticated view except when secondary views hide FAB)
```

Secondary views are mutually exclusive — toggling one clears the others via `Header` callbacks.

---

## 2. State Flow

All global state lives in `App.tsx`. There is no Context, Redux, or external store.

### State ownership map

```
┌─────────────────────────────────────────────────────────────────┐
│ App.tsx                                                         │
│                                                                 │
│  state: AppState          tabs: TabConfig[]    volume: number   │
│  (useState)               (useState +          (useState)       │
│                            localStorage)                        │
│                                                                 │
│  refs: mediaRecorderRef, audioChunksRef, audioContextRef,       │
│        analyserRef, animationFrameRef                           │
└─────────────────────────────────────────────────────────────────┘
         │                    │                    │
         ▼                    ▼                    ▼
    All child            Dashboard,            RecordingOverlay
    components           SettingsPanel
```

### `AppState` fields and who reads/writes them

| Field | Written by | Read by |
|-------|-----------|---------|
| `notes` | `fetchNotes`, `loadLocalNotes`, `addNote`, `deleteNote` | `Dashboard` |
| `history` | `fetchNotes`, `loadLocalNotes`, `addNote` | `HistoryView` |
| `isRecording` | `startRecording`, `processAudio` (end) | FAB visibility, `RecordingOverlay` mount |
| `status` | `startRecording`, `processAudio`, `stopRecording`, errors | `Header`, `RecordingOverlay` |
| `language` | `Login`, `Header` | All views via `lang` prop |
| `isAuthenticated` | `handleAuthSuccess`, auth listener, `logout` | Root render branch |
| `isAdmin` | `handleAuthSuccess` | `Header` (show Admin button) |
| `isAdminView` | `Header` toggles, `onGoHome` | View selection |
| `isHistoryView` | `Header` toggles, `onGoHome` | View selection |
| `isSettingsView` | `Header` toggles, `SettingsPanel.onBack`, `onGoHome` | View selection |
| `whitelist` | `AdminPanel` add/remove | `AdminPanel`, `Login` (passed but unused) |
| `currentUserEmail` | `handleAuthSuccess`, auth listener, `logout` | *(stored, not displayed)* |

### `tabs` state (separate from `AppState`)

| Action | Handler | Persistence |
|--------|---------|-------------|
| Initial load | `useState` initializer reads `localStorage` | `chefvoice_tabs_config` |
| Update | `handleUpdateTabs` → `SettingsPanel` | Written to `localStorage` on every change |

### Local component state (isolated)

| Component | Local state |
|-----------|-------------|
| `Login` | `email`, `password`, `loading`, `error`, `success`, `isRegistering` |
| `Dashboard.NoteColumn` | `isAdding`, `content`, `qty`, `reason` |
| `HistoryView` | `filter`, `search` |
| `SettingsPanel` | `newTitle`, `newColor`, `newIcon` |
| `AdminPanel` | `newEmail` |

### State update direction

```
User action (UI)
    → callback prop to App.tsx
        → setState / setTabs / ref mutation
            → re-render affected children
```

Data never flows upward through a shared store — only through props and callbacks defined in `App.tsx`.

---

## 3. AI Request Flow

Gemini is called only from `App.tsx` → `processAudio()`. There is no streaming; audio is sent as a single batch request after recording stops.

```mermaid
sequenceDiagram
    participant MR as MediaRecorder.onstop
    participant PA as processAudio()
    participant FR as FileReader
    participant AI as GoogleGenAI
    participant HFC as handleFunctionCall()
    participant AN as addNote()

    MR->>PA: audio Blob
    PA->>PA: setState(status: 'processing')
    PA->>FR: readAsDataURL(blob)
    FR-->>PA: base64 string (strip data-URL prefix)
    PA->>AI: new GoogleGenAI({ apiKey })
    PA->>AI: models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [audio part + text prompt],
        config: { systemInstruction, tools: FUNCTIONS }
    })
    AI-->>PA: response.functionCalls[]
    loop each functionCall
        PA->>HFC: fc.name, fc.args
        HFC->>AN: mapped KitchenNote fields
        AN->>AN: Supabase insert OR localStorage fallback
    end
    PA->>PA: setState(status: 'idle', isRecording: false)
```

### Request payload structure

| Part | Source | Value |
|------|--------|-------|
| API key | `process.env.API_KEY` (Vite-injected from `GEMINI_API_KEY`) | Client bundle |
| Model | Hardcoded | `gemini-3.5-flash` |
| Audio | `inlineData.mimeType` + `inlineData.data` | Base64 from recorded blob |
| Text prompt | Hardcoded | `"Przetwórz komendy kucharza."` |
| System instruction | `translations[state.language].systemInstruction` | Language-specific rules |
| Tools | `FUNCTIONS` constant in `App.tsx` | 5 function declarations |

### Function call → note mapping

| Gemini function | `NoteType` | `content` | `metadata` |
|-----------------|------------|-----------|------------|
| `createAlert` | `ALERT` | `args.message` | `{ severity }` |
| `recordWaste` | `WASTE` | `args.item` | `{ quantity, reason }` |
| `addToOrderList` | `ORDER` | `args.item` | `{ item, quantity }` |
| `addToProductionPlan` | `PRODUCTION` | `args.task` | — |
| `addToTomorrowPlan` | `TOMORROW` | `args.task` | — |

### Error path

```
processAudio catch
  → console.error
  → setState(status: 'error')
  → setTimeout 2s → setState(status: 'idle', isRecording: false)
```

No retry, no user-facing error message beyond status indicator color change.

---

## 4. Authentication Flow

Two parallel paths depending on `isSupabaseConfigured` (from `utils/supabase.ts`).

```mermaid
flowchart TD
    START([App mount]) --> CHECK{isSupabaseConfigured?}

    CHECK -->|Yes| GET_SESSION[supabase.auth.getSession]
    GET_SESSION -->|session exists| AUTH_OK[handleAuthSuccess]
    GET_SESSION -->|no session| WAIT[Show Login]

    CHECK -->|No| DEMO_CHECK{localStorage<br/>chefvoice_demo_user?}
    DEMO_CHECK -->|exists| AUTH_OK
    DEMO_CHECK -->|missing| WAIT

    subgraph Supabase listener
        LISTEN[onAuthStateChange] -->|SIGNED_IN| AUTH_OK
        LISTEN -->|SIGNED_OUT| CLEAR[Clear auth + notes + history]
    end

    WAIT --> LOGIN_SUBMIT{User submits Login}
    LOGIN_SUBMIT -->|Supabase| SIGN[signInWithPassword / signUp]
    SIGN -->|success| LISTEN
    SIGN -->|error| LOGIN_ERR[Show error in Login]

    LOGIN_SUBMIT -->|Demo mode| DEMO_SAVE[localStorage.set chefvoice_demo_user]
    DEMO_SAVE --> AUTH_OK

    AUTH_OK --> SET_AUTH[setState: isAuthenticated, email, isAdmin]
    SET_AUTH --> FETCH[fetchNotes]

    LOGOUT[logout] -->|Supabase| SIGN_OUT[supabase.auth.signOut]
    LOGOUT --> DEMO_CLEAR[remove chefvoice_demo_user]
    SIGN_OUT --> CLEAR_STATE[Clear state]
    DEMO_CLEAR --> CLEAR_STATE
```

### Admin detection

```
isAdmin = (email.toLowerCase() === 'admin@chefvoice.com')
```

Hardcoded in `App.tsx` — not tied to Supabase roles.

### Login component responsibilities

| Mode | Behavior |
|------|----------|
| Supabase | `signUp` or `signInWithPassword`; session handled by `onAuthStateChange` in App |
| Demo | Any email accepted after 800ms delay; calls `onDemoLogin(email)` |
| Diagnostics | `getSupabaseDiagnostics()` shown as warning banners when misconfigured |

### Whitelist (not enforced)

`Login` receives `whitelist` prop but **never checks it**. `AdminPanel` can add/remove emails to in-memory `state.whitelist`, which is lost on reload.

---

## 5. Database Flow

Persistence is dual-path: Supabase PostgreSQL when configured, `localStorage` as fallback or demo mode.

```mermaid
flowchart LR
    subgraph App.tsx
        FN[fetchNotes / addNote / deleteNote]
    end

    subgraph Supabase path
        SB[(notes table)]
        AUTH[(auth.users)]
    end

    subgraph Local path
        LS[(localStorage)]
    end

    FN -->|isSupabaseConfigured| SB
    FN -->|fallback / demo| LS

    SB -.->|user_id on insert| AUTH
```

### Operations detail

#### Read — `fetchNotes()`

```
isSupabaseConfigured?
  Yes → supabase.from('notes').select('*').order('timestamp', desc)
          → success: setState(notes + history = data)
          → error:   loadLocalNotes() fallback
  No  → loadLocalNotes()
        → JSON.parse(localStorage['chefvoice_local_notes'])
```

#### Create — `addNote(note)`

```
Generate id (crypto.randomUUID) + timestamp (ISO string)
isSupabaseConfigured?
  Yes → supabase.auth.getUser()
          → insert({ ...note, user_id }).select().single()
          → success: prepend to notes + history in state
          → error:   fall through to local
  Always (fallback) → prepend to notes + history
                      → localStorage.setItem('chefvoice_local_notes', JSON.stringify)
```

#### Delete — `deleteNote(id)`

```
isSupabaseConfigured?
  Yes → supabase.from('notes').delete().eq('id', id)
        (errors logged, not blocking)
Always → filter note from state.notes
         → localStorage.setItem (even in Supabase mode)
```

### Inferred `notes` table schema

| Column | Type | Set by |
|--------|------|--------|
| `id` | UUID | Client (`crypto.randomUUID`) |
| `user_id` | UUID | Supabase auth user on insert |
| `type` | TEXT | `NoteType` enum or custom tab id |
| `content` | TEXT | Note body |
| `timestamp` | TIMESTAMPTZ | Client ISO string |
| `metadata` | JSONB | Optional `{ severity, quantity, item, reason }` |

### Data consistency notes

- `history` is only updated on fetch and add — **not on delete** (deleted notes remain in history)
- Supabase fetch uses `select('*')` with no `user_id` filter in code (relies on RLS if configured server-side)
- `deleteNote` always writes to `localStorage`, creating potential drift between Supabase and local cache

### Tab configuration storage (separate from notes)

| Key | Content | Managed by |
|-----|---------|------------|
| `chefvoice_tabs_config` | `TabConfig[]` JSON | `App.handleUpdateTabs` via `SettingsPanel` |
| `chefvoice_demo_user` | Email string | `Login` (demo), cleared on `logout` |
| `chefvoice_local_notes` | `KitchenNote[]` JSON | `addNote`, `deleteNote`, `loadLocalNotes` |

---

## 6. Voice Recording Flow

Recording is fully client-side using Web APIs. No server involved until `processAudio` calls Gemini.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> listening: startRecording() — user taps FAB
    listening --> processing: stopRecording() — user taps overlay stop
    processing --> idle: processAudio() completes
    processing --> error: processAudio() throws
    error --> idle: after 2s timeout
    idle --> error: getUserMedia denied/fails
    listening --> listening: updateVolume() RAF loop
```

### `startRecording()` step-by-step

```
1. navigator.mediaDevices.getUserMedia({ audio: true })
2. Reset audioChunksRef = []
3. new MediaRecorder(stream)
   ├── ondataavailable → push chunk to audioChunksRef
   └── onstop → Blob(chunks) → processAudio(blob) → stop all tracks
4. new AudioContext + AnalyserNode connected to stream
5. requestAnimationFrame loop → setVolume (frequency data average)
6. mediaRecorder.start()
7. setState(isRecording: true, status: 'listening')
```

### `stopRecording()` step-by-step

```
1. mediaRecorderRef.stop()        → triggers onstop → processAudio
2. cancelAnimationFrame
3. audioContextRef.close()
4. setVolume(0)
```

Note: `isRecording` is set to `false` only inside `processAudio` completion/error — not in `stopRecording` itself. The overlay stays visible during processing.

### UI coupling

| Element | Visible when | Action |
|---------|-------------|--------|
| Record FAB (bottom center) | Dashboard view, `!isRecording` | `onClick → startRecording` |
| `RecordingOverlay` | `isRecording === true` | Shows waveform, stop button → `stopRecording` |
| Header status dot | Always (authenticated) | Reflects `state.status` |

### Volume visualization path

```
AnalyserNode.getByteFrequencyData()
  → average / 128
  → setVolume in App
  → prop to RecordingOverlay
  → bar heights in waveform UI
```

`utils/audioHelpers.ts` (`encode`, `decode`, `decodeAudioData`) is **not used** in the current recording flow — it is leftover from an earlier Gemini Live implementation.

---

## 7. File Structure

```
chefvoice---inteligentny-asystent-kucharza/
│
├── Entry & shell
│   ├── index.html              HTML shell, Tailwind CDN, import map, mounts #root
│   ├── index.tsx               ReactDOM.createRoot → <App />
│   └── vite.config.ts          Dev server, env injection, @ alias
│
├── Application core
│   ├── App.tsx                 Root component — auth, notes, AI, recording, routing
│   ├── types.ts                NoteType, KitchenNote, AppState, TabConfig, Language
│   └── translations.ts         i18n strings (pl/en/ua) + getTabTitle()
│
├── components/
│   ├── Login.tsx               Auth UI + Supabase diagnostics
│   ├── Header.tsx              Navigation, language, status, logout
│   ├── Dashboard.tsx           Kanban columns (NoteColumn, NoteCard inline)
│   ├── RecordingOverlay.tsx    Full-screen recording UI
│   ├── HistoryView.tsx         Searchable note history
│   ├── AdminPanel.tsx          Email whitelist UI
│   ├── SettingsPanel.tsx       Tab configuration UI
│   └── Logo.tsx                Brand SVG logo
│
├── utils/
│   ├── supabase.ts             Supabase client, isSupabaseConfigured, diagnostics
│   └── audioHelpers.ts         Unused base64/audio buffer helpers
│
├── Config & metadata
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── .gitignore
│   ├── metadata.json           AI Studio app metadata (microphone permission)
│   └── README.md
│
└── migrated_prompt_history/    AI Studio migration artifact (not used at runtime)
    └── prompt_2026-01-28T20_48_39.350Z.json
```

### Module dependency graph (imports)

```
index.tsx
  └── App.tsx
        ├── @google/genai
        ├── utils/supabase.ts → @supabase/supabase-js
        ├── types.ts
        ├── translations.ts → types.ts
        └── components/*
              ├── types.ts
              ├── translations.ts
              └── Logo.tsx (Login, Header only)

utils/supabase.ts     → @supabase/supabase-js (no internal deps)
utils/audioHelpers.ts → (no imports, not imported anywhere)
translations.ts       → types.ts
types.ts              → (leaf module)
```

---

## 8. Dependencies Between Components

### Props & callbacks matrix

| Child | Receives from App | Sends to App via |
|-------|-------------------|------------------|
| `Login` | `lang`, `whitelist` | `onLangChange`, `onDemoLogin` |
| `Header` | `status`, `currentLang`, `isAdmin`, view flags | `onLangChange`, `onLogout`, `onToggle*`, `onGoHome` |
| `Dashboard` | `notes`, `lang`, `tabs` | `onDeleteNote`, `onAddNote` |
| `HistoryView` | `history`, `lang` | — (read-only) |
| `AdminPanel` | `whitelist`, `lang` | `onAdd`, `onRemove` |
| `SettingsPanel` | `tabs`, `lang` | `onUpdateTabs`, `onBack` |
| `RecordingOverlay` | `status`, `lang`, `volume` | `onStop` |

### External service dependencies

```
App.tsx
  ├── utils/supabase.ts ──────► Supabase Auth + PostgreSQL
  ├── @google/genai ──────────► Google Gemini API
  ├── Browser MediaRecorder ──► Microphone hardware
  ├── Browser AudioContext ───► Volume analysis
  ├── Browser FileReader ─────► Base64 encoding
  ├── localStorage ───────────► Demo auth, notes, tab config
  └── translations.ts ────────► Static i18n (no network)

Login.tsx
  ├── utils/supabase.ts ──────► Supabase Auth (signUp/signIn)
  └── getSupabaseDiagnostics() ► Config validation only
```

### Coupling assessment

| Relationship | Coupling level | Notes |
|-------------|----------------|-------|
| App → all components | **Tight** | App owns all business logic; children are mostly presentational |
| Dashboard → types/translations | **Loose** | Self-contained column rendering |
| Login → supabase | **Medium** | Direct Supabase calls inside component |
| Components → each other | **None** | Siblings never import each other (except Logo) |
| App → Gemini | **Tight** | AI logic embedded in App, not abstracted |

---

## 9. Which Parts Should Become Services

Extracting logic from `App.tsx` into dedicated service modules (or hooks wrapping services) would improve testability without changing behavior.

### Recommended services

| Service | Extract from | Responsibility |
|---------|-------------|----------------|
| **`authService`** | `App.tsx`, `Login.tsx` | `getSession`, `onAuthStateChange`, `signIn`, `signUp`, `signOut`, demo login, `isAdmin` check |
| **`notesService`** | `App.tsx` | `fetchNotes`, `addNote`, `deleteNote`, Supabase vs localStorage routing |
| **`geminiService`** | `App.tsx` | `FUNCTIONS` declarations, `processAudio`, `handleFunctionCall`, API client init |
| **`recordingService`** | `App.tsx` | `startRecording`, `stopRecording`, volume analysis, MediaRecorder lifecycle |
| **`tabsService`** | `App.tsx`, `SettingsPanel` | Load/save `TabConfig[]` from localStorage, default tab config |
| **`supabaseClient`** | `utils/supabase.ts` | Already exists — keep as lib, add typed table helpers |

### Recommended hooks (thin wrappers over services)

| Hook | Wraps | Exposes to components |
|------|-------|----------------------|
| `useAuth` | `authService` | `user`, `isAdmin`, `login`, `logout`, `isAuthenticated` |
| `useNotes` | `notesService` | `notes`, `history`, `addNote`, `deleteNote`, `loading` |
| `useRecording` | `recordingService` + `geminiService` | `isRecording`, `status`, `volume`, `start`, `stop` |
| `useTabs` | `tabsService` | `tabs`, `updateTabs` |
| `useLanguage` | `translations.ts` | `lang`, `setLang`, `t` (current translation object) |

### Constants to extract

| Current location | Target |
|-----------------|--------|
| `FUNCTIONS` in `App.tsx` | `constants/geminiFunctions.ts` |
| `ADMIN_EMAIL`, `STORAGE_KEY` in `App.tsx` | `constants/config.ts` |
| Default tabs array in `App.tsx` | `constants/defaultTabs.ts` |

### Components that should stay as UI only

- `Dashboard`, `HistoryView`, `RecordingOverlay`, `Header`, `Logo`, `AdminPanel`, `SettingsPanel`
- `Login` should delegate auth calls to `authService` but keep form UI

### Future backend service (not in codebase today)

| Service | Why |
|---------|-----|
| **`/api/process-audio` edge function** | Move Gemini API key off the client; validate and proxy audio requests |

---

## 10. Refactoring Priorities (Highest → Lowest)

### Priority 1 — Critical (security & data integrity)

| # | Refactor | Rationale |
|---|----------|-----------|
| 1.1 | **Proxy Gemini calls through a backend** | API key is exposed in the client bundle via Vite `define` |
| 1.2 | **Add Supabase RLS + user-scoped queries** | `select('*')` without `user_id` filter risks cross-user data exposure |
| 1.3 | **Fix dual-write drift on delete** | `deleteNote` always updates localStorage even in Supabase mode |

### Priority 2 — High (maintainability & correctness)

| # | Refactor | Rationale |
|---|----------|-----------|
| 2.1 | **Extract `App.tsx` into services + hooks** | ~410 lines mixing 5 concerns; blocks testing and parallel work |
| 2.2 | **Enforce or remove whitelist feature** | Admin UI implies access control that does not exist |
| 2.3 | **Replace hardcoded admin email with Supabase role** | Trivial to bypass in demo mode |
| 2.4 | **Sync `history` on delete** | Deleted notes still appear in history view |
| 2.5 | **Add client-side router** | Boolean view flags prevent deep linking and browser history |

### Priority 3 — Medium (feature completeness & UX)

| # | Refactor | Rationale |
|---|----------|-----------|
| 3.1 | **Align custom tabs with AI function mapping** | Voice commands cannot populate `CUSTOM_*` tabs |
| 3.2 | **Add PRODUCTION to default tabs or remove its function** | `addToProductionPlan` exists but column is hidden by default |
| 3.3 | **Internationalize RecordingOverlay hardcoded Polish strings** | Breaks en/ua UX |
| 3.4 | **Add user-visible error handling for AI/DB failures** | Failures only logged to console |
| 3.5 | **Persist whitelist to Supabase** | Data lost on every reload |

### Priority 4 — Low (code hygiene & DX)

| # | Refactor | Rationale |
|---|----------|-----------|
| 4.1 | **Remove or rewire `audioHelpers.ts`** | Dead code from earlier Gemini Live iteration |
| 4.2 | **Deduplicate icon SVGs** | Same icons defined in `Dashboard` and `HistoryView` |
| 4.3 | **Split `Dashboard.tsx` sub-components into separate files** | `NoteColumn`, `NoteCard` are large inline blocks |
| 4.4 | **Replace Tailwind CDN with build-time PostCSS plugin** | Production reliability and bundle size |
| 4.5 | **Add `index.css` or remove reference** | 404 in browser console |
| 4.6 | **Remove `migrated_prompt_history/` from project** | Not used at runtime |
| 4.7 | **Introduce `src/` directory layout** | Standard convention for growing projects |

### Priority 5 — Lowest (nice to have)

| # | Refactor | Rationale |
|---|----------|-----------|
| 5.1 | **Add unit tests for services** | No test infrastructure exists |
| 5.2 | **Add Supabase real-time subscriptions** | Multi-device kitchen sync |
| 5.3 | **Add React error boundaries** | Single unhandled error crashes entire app |
| 5.4 | **Type Gemini function args strictly** | `args: any` in `handleFunctionCall` |
| 5.5 | **Add loading skeletons on initial fetch** | Empty dashboard flash on slow network |

---

## Quick Reference: End-to-End User Journey

```
Login (Supabase or demo)
  → fetchNotes → Dashboard with tab columns
  → Tap mic FAB → startRecording → RecordingOverlay
  → Speak → Tap stop → processAudio → Gemini function calls
  → addNote → Supabase/localStorage → Dashboard re-renders
  → Optional: History (read), Settings (tabs), Admin (whitelist)
  → Logout → clear session + notes from state
```

This document describes the **current** architecture as implemented. See `PROJECT_ANALYSIS.md` for broader project context, technology inventory, and suggested folder structure.
