# ChefOS — Database Architecture

Production-grade multi-tenant PostgreSQL schema for Supabase.  
Designed to support **thousands of organizations** with strict tenant isolation via Row Level Security.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "auth_user_id"
    ORGANIZATIONS ||--|{ DEPARTMENTS : "has"
    ORGANIZATIONS ||--|{ PROFILES : "employs"
    ORGANIZATIONS ||--|{ BOARDS : "owns"
    ORGANIZATIONS ||--|{ NOTES : "scopes"

    DEPARTMENTS ||--|{ PROFILES : "assigned_to"
    DEPARTMENTS ||--|{ BOARDS : "contains"
    DEPARTMENTS ||--|{ NOTES : "originates"
    DEPARTMENTS ||--o{ NOTE_VISIBLE_DEPARTMENTS : "shared_with"

    BOARDS ||--|{ NOTES : "contains"
    PROFILES ||--o{ NOTES : "created_by"
    NOTES ||--o{ NOTE_VISIBLE_DEPARTMENTS : "visibility_junction"
    NOTES ||--o| TIMELINE_NOTES : "projected_as"

    ORGANIZATIONS {
        uuid id PK
        text name
        text slug UK
        text logo_url
        organization_status status
        jsonb settings
        timestamptz created_at
        timestamptz updated_at
    }

    DEPARTMENTS {
        uuid id PK
        uuid organization_id FK
        text name
        text icon
        text color
        int position
        boolean is_active
        timestamptz created_at
    }

    PROFILES {
        uuid id PK
        uuid auth_user_id FK UK
        uuid organization_id FK
        uuid department_id FK
        text full_name
        text email
        user_role role
        text avatar_url
        boolean is_active
        timestamptz created_at
    }

    BOARDS {
        uuid id PK
        uuid organization_id FK
        uuid department_id FK
        text name
        int position
        text icon
        text color
        boolean is_active
        timestamptz created_at
    }

    NOTES {
        uuid id PK
        uuid board_id FK
        uuid organization_id FK
        uuid department_id FK
        uuid created_by FK
        text title
        jsonb content
        note_visibility visibility
        boolean is_completed
        text ai_summary
        text ai_category
        text_array ai_tags
        timestamptz created_at
        timestamptz updated_at
    }

    NOTE_VISIBLE_DEPARTMENTS {
        uuid note_id PK,FK
        uuid department_id PK,FK
        uuid organization_id FK
        timestamptz created_at
    }

    TIMELINE_NOTES {
        note VIEW
        boolean is_cross_department
        boolean shared_with_my_department
    }
```

---

## 2. Hierarchy & Tenant Model

```
Organization (tenant root)
├── Departments (Kitchen, Bar, Reception…)
│   ├── Boards (same engine for every department)
│   │   └── Notes (voice/AI structured data)
│   └── Users (profiles assigned to department)
└── Timeline (VIEW over notes — not a separate table)
```

**Tenant boundary:** `organization_id` is denormalized onto every hot table (`profiles`, `boards`, `notes`, `note_visible_departments`) so RLS policies and indexes never require multi-table joins to enforce isolation.

**Auth boundary:** `profiles.auth_user_id` → `auth.users.id`. The application never uses `auth.users` directly for business logic.

**Single source of truth:** Notes exist once. Boards display them by `board_id`. Timeline displays them by `visibility`. Sharing references departments via `note_visible_departments` — notes are never duplicated.

---

## 3. Tables & Views

| Object | Type | Purpose |
|--------|------|---------|
| `organizations` | Table | Tenant root (hotel/restaurant) |
| `departments` | Table | Operational units |
| `profiles` | Table | App user linked to Supabase Auth |
| `boards` | Table | Kanban columns — **identical engine for all departments** |
| `notes` | Table | Structured voice/AI notes — **single source of truth** |
| `note_visible_departments` | Table | Cross-dept sharing junction (no note duplication) |
| `timeline_notes` | **View** | Filtered projection of shared notes |

---

## 4. Timeline — View over Notes (not a table)

### Why no `timeline_events` table?

A separate timeline table would:

- **Duplicate data** — every shared note would need a mirror row in timeline
- **Drift** — note edits, deletes, or visibility changes would require sync logic
- **Extra writes** — every share action becomes two inserts instead of one
- **Extra RLS** — another table to secure with identical tenant rules

Slack threads, Notion blocks, and Linear issues don't copy content into a feed table — the feed is a **query over the canonical object**. ChefOS follows the same pattern.

### How it works

`timeline_notes` is a PostgreSQL view with `security_invoker = true`, so existing RLS on `notes` applies automatically.

```sql
-- View definition (simplified)
SELECT n.*, ...
FROM notes n
WHERE n.visibility <> 'private';
```

A note appears in Timeline when:

| Condition | Appears in Timeline? |
|-----------|---------------------|
| `visibility = 'private'` | No |
| `visibility = 'department'` | Yes — visible to that department |
| `visibility = 'selected_departments'` | Yes — if your dept is in junction table |
| `visibility = 'organization'` | Yes — visible org-wide |

### Query examples

```sql
-- Org-wide timeline feed (newest shared notes)
SELECT *
FROM timeline_notes
ORDER BY created_at DESC
LIMIT 50;

-- Notes shared specifically with my department
SELECT *
FROM timeline_notes
WHERE shared_with_my_department = true
ORDER BY created_at DESC;

-- Cross-department shares only
SELECT *
FROM timeline_notes
WHERE is_cross_department = true
ORDER BY created_at DESC;
```

No triggers, no sync jobs, no duplicate storage.

---

## 5. Boards — Generic Engine

The `boards` table has **zero Kitchen-specific logic**. Constraints are department-agnostic:

| Constraint | Purpose |
|------------|---------|
| `UNIQUE (organization_id, department_id, name)` | No duplicate board names within a department |
| `department_id NOT NULL` | Every board belongs to exactly one department |
| `position >= 0` | Ordered columns within a department |

Kitchen, Bar, Reception, and Housekeeping all use the same table, same RLS policies, same API. The **only** difference is seed data at onboarding.

### Seeding architecture

```
seed_default_departments()          → 6 departments
seed_default_boards()               → calls generic seeder for Kitchen (MVP)
seed_boards_for_department()        → generic: any dept + JSON board array
default_board_templates(name)       → returns seed JSON per department name
```

To seed Bar boards later:

```sql
SELECT seed_boards_for_department(
  p_organization_id := '...',
  p_department_name := 'Bar',
  p_boards := default_board_templates('Bar')
);
```

Or pass custom JSON:

```sql
SELECT seed_boards_for_department(
  '...', 'Housekeeping', '[
    {"name":"To Do", "position":0, "icon":"check-square", "color":"emerald"},
    {"name":"Rooms",  "position":1, "icon":"door-open",   "color":"blue"}
  ]'::jsonb
);
```

---

## 6. Notes — JSONB Structure

All multilingual content, attachments, and tags live inside `content` JSONB. No separate translation tables.

### `content` schema

```json
{
  "original": "Brakuje pomidorów na jutro",

  "translations": {
    "en": "Running low on tomatoes for tomorrow",
    "uk": "Закінчуються помідори на завтра",
    "pl": "Brakuje pomidorów na jutro"
  },

  "attachments": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "type": "image",
      "url": "https://storage.supabase.co/.../photo.jpg",
      "name": "delivery-photo.jpg",
      "mime_type": "image/jpeg",
      "size_bytes": 204800,
      "thumbnail_url": "https://storage.supabase.co/.../thumb.jpg",
      "metadata": {}
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "type": "pdf",
      "url": "https://storage.supabase.co/.../invoice.pdf",
      "name": "supplier-invoice.pdf",
      "mime_type": "application/pdf",
      "size_bytes": 512000,
      "metadata": { "pages": 2 }
    },
    {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "type": "recipe",
      "url": "https://storage.supabase.co/.../recipe.json",
      "name": "Tomato Soup",
      "mime_type": "application/json",
      "metadata": {
        "servings": 4,
        "prep_time_min": 30
      }
    }
  ],

  "tags": ["urgent", "delivery", "tomatoes"],
  "priority": "high"
}
```

### `metadata` schema (AI / domain extensions)

```json
{
  "transcript_confidence": 0.94,
  "extracted_entities": {
    "item": "tomatoes",
    "quantity": "2 kg",
    "reason": "end of delivery"
  },
  "recipe": {
    "name": "Tomato Soup",
    "ingredients": ["tomatoes", "onion", "cream"],
    "steps": ["Chop tomatoes", "Simmer 20 min"]
  },
  "voice": {
    "duration_ms": 4200,
    "model": "gemini-2.0-flash"
  },
  "severity": "high"
}
```

### AI columns (schema prepared, logic not implemented)

| Column | Type | Purpose |
|--------|------|---------|
| `ai_summary` | `text` | Short AI-generated summary |
| `ai_category` | `text` | AI-assigned category (waste, order, alert…) |
| `ai_tags` | `text[]` | AI-extracted tags for search/filter |

These are nullable and populated asynchronously by a future Edge Function. Indexed for query performance.

---

## 7. Cross-Department Sharing

One note, one row. Sharing changes `visibility` and optionally adds junction rows.

```
visibility = 'private'              → creator only
visibility = 'department'           → all members of note's department
visibility = 'selected_departments' → departments listed in note_visible_departments
visibility = 'organization'         → everyone in the org
```

```sql
-- Share note with Bar and Reception (note stays in Kitchen board)
UPDATE notes SET visibility = 'selected_departments' WHERE id = '...';

INSERT INTO note_visible_departments (note_id, department_id, organization_id)
VALUES
  ('...', '<bar-dept-id>', '<org-id>'),
  ('...', '<reception-dept-id>', '<org-id>');
```

The note remains on its original board. Other departments see it in their Timeline.

---

## 8. Enums

### `user_role`
| Value | Permissions |
|-------|-------------|
| `owner` | Full org control, delete org, billing |
| `admin` | Manage users, departments, all notes |
| `manager` | Manage dept boards/notes, invite users |
| `member` | Create/edit own notes, view per visibility |

### `note_visibility`
| Value | Who can read | In Timeline? |
|-------|--------------|----------------|
| `private` | Creator only (+ owner/admin) | No |
| `department` | All members of note's department | Yes |
| `selected_departments` | Departments in junction table | Yes |
| `organization` | Everyone in the org | Yes |

### `organization_status`
`active` | `trial` | `suspended` | `archived`

---

## 9. Default Data (Automatic)

When a row is inserted into `organizations`, trigger `trg_organization_created` runs:

**6 departments seeded:**

| Name | Icon | Color |
|------|------|-------|
| Kitchen | chef-hat | orange |
| Restaurant | utensils | rose |
| Reception | concierge-bell | blue |
| Bar | wine | purple |
| Housekeeping | sparkles | emerald |
| Management | briefcase | amber |

**Kitchen boards seeded (MVP default via generic engine):**

| Board | Position | Icon | Color |
|-------|----------|------|-------|
| To Do | 0 | check-square | blue |
| Shopping | 1 | shopping-cart | indigo |
| Tomorrow | 2 | calendar | cyan |
| Waste | 3 | trash-2 | rose |
| Orders | 4 | clipboard-list | amber |

Bar, Reception, and Housekeeping templates exist in `default_board_templates()` and can be seeded on demand.

---

## 10. Row Level Security

All tables have RLS **enabled and forced**. The `timeline_notes` view inherits RLS from `notes` via `security_invoker`.

### Helper functions (SECURITY DEFINER)

| Function | Returns |
|----------|---------|
| `get_my_profile_id()` | Current user's profile UUID |
| `get_my_organization_id()` | Current user's org UUID |
| `get_my_department_id()` | Current user's department UUID |
| `get_my_role()` | Current user's role enum |
| `has_min_role(required)` | Role hierarchy check |
| `can_view_note(...)` | Visibility-aware note access |
| `is_timeline_visible(visibility)` | Whether note appears in Timeline |

### Policy summary

| Table / View | SELECT | INSERT | UPDATE | DELETE |
|--------------|--------|--------|--------|--------|
| organizations | Own org | Onboarding only | Admin+ | Owner only |
| departments | Own org | Admin+ | Admin+ | Admin+ |
| profiles | Own org | Self or Admin+ | Self or Admin+ | Admin+ (not self) |
| boards | Own org | Manager+ (own dept) or Admin+ | Manager+ or Admin+ | Admin+ |
| notes | Visibility rules | Member (own dept) or Admin+ | Author or Manager+ | Author or Admin+ |
| note_visible_departments | Own org | Author or Manager+ | — | Author or Manager+ |
| timeline_notes | Inherits from notes | — | — | — |

---

## 11. Indexes Strategy

| Pattern | Index |
|---------|-------|
| Tenant scoping | `idx_*_organization_id` on every table |
| Board dashboard | `idx_notes_board_open (board_id, created_at DESC) WHERE NOT is_completed` |
| Department inbox | `idx_notes_dept_open (department_id, created_at DESC) WHERE NOT is_completed` |
| **Timeline feed** | `idx_notes_timeline_feed (organization_id, created_at DESC) WHERE visibility <> 'private'` |
| AI category filter | `idx_notes_ai_category (organization_id, ai_category)` |
| AI tags search | `idx_notes_ai_tags GIN` |
| Content JSONB queries | `idx_notes_content_gin GIN (jsonb_path_ops)` |
| Share lookups | `idx_note_visible_departments_note_id` |

---

## 12. Folder Structure

```
chef_voice/
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 20260706100000_extensions_and_enums.sql
│   │   ├── 20260706100001_core_tables.sql
│   │   ├── 20260706100002_indexes.sql
│   │   ├── 20260706100003_helper_functions.sql
│   │   ├── 20260706100004_triggers.sql
│   │   ├── 20260706100005_default_data_functions.sql
│   │   ├── 20260706100006_rls_policies.sql
│   │   └── 20260706110000_timeline_view_ai_boards_generic.sql  ← NEW
│   └── docs/
│       └── DATABASE_ARCHITECTURE.md
├── types/
│   └── database.ts
└── utils/
    └── supabase.ts
```

### Apply migrations

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

---

## 13. Application Integration

### Onboard new organization

```typescript
const { data } = await supabase.rpc('create_organization_with_owner', {
  p_org_name: 'Hotel Bristol',
  p_full_name: 'Jan Kowalski',
  p_department_name: 'Kitchen',
});
```

### Fetch timeline (shared notes)

```typescript
const { data: feed } = await supabase
  .from('timeline_notes')
  .select('*, profiles:created_by(full_name, avatar_url)')
  .order('created_at', { ascending: false })
  .limit(50);
```

### Seed boards for another department

```typescript
const { data } = await supabase.rpc('seed_boards_for_department', {
  p_organization_id: orgId,
  p_department_name: 'Bar',
  p_boards: [
    { name: 'To Do', position: 0, icon: 'check-square', color: 'purple' },
    { name: 'Stock', position: 1, icon: 'package', color: 'indigo' },
  ],
});
```

### Share note with departments

```typescript
// 1. Update visibility
await supabase.from('notes').update({ visibility: 'selected_departments' }).eq('id', noteId);

// 2. Add department references (no note duplication)
await supabase.from('note_visible_departments').insert([
  { note_id: noteId, department_id: barDeptId, organization_id: orgId },
  { note_id: noteId, department_id: receptionDeptId, organization_id: orgId },
]);
```

---

## 14. Migration Order

1. `extensions_and_enums` — enums
2. `core_tables` — tables (includes legacy `timeline_events`, removed in step 8)
3. `indexes` — performance indexes
4. `helper_functions` — RLS helpers, validators
5. `triggers` — `updated_at`, consistency
6. `default_data_functions` — seed triggers + onboarding RPCs
7. `rls_policies` — RLS on all tables
8. **`timeline_view_ai_boards_generic`** — drop `timeline_events`, add AI columns, generic boards, `timeline_notes` view

---

## 15. Future Improvements

| Priority | Item | Notes |
|----------|------|-------|
| P0 | Edge Function for AI | Populate `ai_summary`, `ai_category`, `ai_tags` |
| P0 | Supabase Storage integration | `attachments[].url` points to storage bucket |
| P1 | `organization_invites` table | Email invite tokens |
| P1 | Supabase Realtime on `notes` | Multi-device sync |
| P1 | Auto-seed all department boards | Call `seed_boards_for_department` for each dept at org creation |
| P2 | `organizations.settings.board_templates` | Per-org customizable board templates |
| P2 | Full-text search | `tsvector` on `title` + `content->>'original'` |
| P2 | Partition `notes` by `organization_id` | At ~10M rows |
