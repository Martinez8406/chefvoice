-- =============================================================================
-- ChefOS — Core Tables
-- Hierarchy: Organization → Department → User (Profile) → Board → Note
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. organizations
-- ---------------------------------------------------------------------------
CREATE TABLE public.organizations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug          text NOT NULL,
  logo_url      text,
  status        public.organization_status NOT NULL DEFAULT 'trial',
  settings      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT organizations_name_length CHECK (char_length(name) <= 200),
  CONSTRAINT organizations_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT organizations_logo_url_format CHECK (
    logo_url IS NULL OR logo_url ~ '^https?://'
  )
);

COMMENT ON TABLE public.organizations IS
  'Top-level tenant boundary. Every row in child tables is scoped by organization_id.';

-- ---------------------------------------------------------------------------
-- 2. departments
-- ---------------------------------------------------------------------------
CREATE TABLE public.departments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name            text NOT NULL CHECK (char_length(trim(name)) >= 1),
  icon            text NOT NULL DEFAULT 'building',
  color           text NOT NULL DEFAULT 'slate',
  position        integer NOT NULL DEFAULT 0,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT departments_name_length CHECK (char_length(name) <= 100),
  CONSTRAINT departments_unique_name_per_org UNIQUE (organization_id, name),
  CONSTRAINT departments_position_non_negative CHECK (position >= 0)
);

COMMENT ON TABLE public.departments IS
  'Operational units within an organization (Kitchen, Bar, Reception, etc.).';

-- ---------------------------------------------------------------------------
-- 3. profiles (linked to Supabase Auth)
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id    uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id   uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  full_name       text NOT NULL DEFAULT '',
  email           text NOT NULL,
  role            public.user_role NOT NULL DEFAULT 'member',
  avatar_url      text,
  is_active       boolean NOT NULL DEFAULT true,
  last_seen_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT profiles_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT profiles_full_name_length CHECK (char_length(full_name) <= 200),
  CONSTRAINT profiles_avatar_url_format CHECK (
    avatar_url IS NULL OR avatar_url ~ '^https?://'
  )
);

COMMENT ON TABLE public.profiles IS
  'Application user profile. One auth.users row maps to exactly one profile per organization context.';

-- ---------------------------------------------------------------------------
-- 4. boards
-- ---------------------------------------------------------------------------
CREATE TABLE public.boards (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id   uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name            text NOT NULL CHECK (char_length(trim(name)) >= 1),
  position        integer NOT NULL DEFAULT 0,
  icon            text NOT NULL DEFAULT 'layout-grid',
  color           text NOT NULL DEFAULT 'slate',
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT boards_name_length CHECK (char_length(name) <= 100),
  CONSTRAINT boards_unique_name_per_department UNIQUE (organization_id, department_id, name),
  CONSTRAINT boards_position_non_negative CHECK (position >= 0)
);

COMMENT ON TABLE public.boards IS
  'Kanban columns within a department (To Do, Shopping, Tomorrow, Waste, Orders).';

-- ---------------------------------------------------------------------------
-- 5. notes
-- ---------------------------------------------------------------------------
CREATE TABLE public.notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id        uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id   uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title           text NOT NULL DEFAULT '',
  content         jsonb NOT NULL DEFAULT '{}'::jsonb,
  visibility      public.note_visibility NOT NULL DEFAULT 'department',
  is_completed    boolean NOT NULL DEFAULT false,
  completed_at    timestamptz,
  source_lang     text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT notes_title_length CHECK (char_length(title) <= 500),
  CONSTRAINT notes_completed_at_consistency CHECK (
    (is_completed = false AND completed_at IS NULL)
    OR (is_completed = true)
  )
);

COMMENT ON TABLE public.notes IS
  'Voice/AI-generated structured notes. content is JSONB for multilingual and typed fields.';
COMMENT ON COLUMN public.notes.content IS
  'Structured note body, e.g. {"pl":"...","en":"...","ua":"..."} or AI-extracted fields.';
COMMENT ON COLUMN public.notes.metadata IS
  'AI metadata: severity, quantity, item, reason, original transcript, etc.';

-- ---------------------------------------------------------------------------
-- 6. note_visible_departments (for visibility = selected_departments)
-- ---------------------------------------------------------------------------
CREATE TABLE public.note_visible_departments (
  note_id         uuid NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  department_id   uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (note_id, department_id)
);

COMMENT ON TABLE public.note_visible_departments IS
  'Junction table for cross-department note sharing when visibility = selected_departments.';

-- ---------------------------------------------------------------------------
-- 7. timeline_events (future — schema prepared, not used in MVP)
-- ---------------------------------------------------------------------------
CREATE TABLE public.timeline_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id   uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  note_id         uuid REFERENCES public.notes(id) ON DELETE SET NULL,
  actor_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type      text NOT NULL,
  payload         jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT timeline_events_type_length CHECK (char_length(event_type) <= 100)
);

COMMENT ON TABLE public.timeline_events IS
  'Audit and activity feed. Prepared for future Timeline feature.';
