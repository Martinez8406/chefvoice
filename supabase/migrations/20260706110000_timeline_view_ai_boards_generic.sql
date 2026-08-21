-- =============================================================================
-- ChefOS — Architecture improvements
-- 1. Remove timeline_events (Timeline = filtered view over notes)
-- 2. Expand notes JSONB structure + AI columns
-- 3. Generic boards seeding engine (department-agnostic)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Remove timeline_events table and policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "timeline_insert_member" ON public.timeline_events;
DROP POLICY IF EXISTS "timeline_select_own_org" ON public.timeline_events;

DROP TABLE IF EXISTS public.timeline_events CASCADE;

-- ---------------------------------------------------------------------------
-- 2. Notes — AI columns (schema only, no processing logic)
-- ---------------------------------------------------------------------------
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS ai_summary  text,
  ADD COLUMN IF NOT EXISTS ai_category text,
  ADD COLUMN IF NOT EXISTS ai_tags     text[];

COMMENT ON COLUMN public.notes.ai_summary IS
  'AI-generated short summary. Populated asynchronously by future Edge Function.';
COMMENT ON COLUMN public.notes.ai_category IS
  'AI-assigned category label (e.g. waste, order, alert). Nullable until processed.';
COMMENT ON COLUMN public.notes.ai_tags IS
  'AI-extracted tags for search and filtering. Nullable until processed.';

-- ---------------------------------------------------------------------------
-- 3. Notes — expanded JSONB structure
-- ---------------------------------------------------------------------------
ALTER TABLE public.notes
  ALTER COLUMN content SET DEFAULT jsonb_build_object(
    'original',     '',
    'translations', '{}'::jsonb,
    'attachments',  '[]'::jsonb,
    'tags',         '[]'::jsonb,
    'priority',     'normal'
  );

ALTER TABLE public.notes
  ADD CONSTRAINT notes_content_is_object
  CHECK (jsonb_typeof(content) = 'object');

ALTER TABLE public.notes
  ADD CONSTRAINT notes_metadata_is_object
  CHECK (jsonb_typeof(metadata) = 'object');

COMMENT ON TABLE public.notes IS
  'Voice/AI-generated structured notes. Single source of truth for boards and timeline.';

COMMENT ON COLUMN public.notes.content IS
  'Canonical note payload (JSONB). Schema:
  {
    "original": "<voice transcript in source language>",
    "translations": { "en": "...", "uk": "...", "pl": "..." },
    "attachments": [
      {
        "id": "uuid",
        "type": "image|pdf|recipe|audio|file",
        "url": "https://...",
        "name": "menu.pdf",
        "mime_type": "application/pdf",
        "size_bytes": 102400,
        "thumbnail_url": "https://...",
        "metadata": { "recipe_id": "...", "pages": 3 }
      }
    ],
    "tags": ["urgent", "delivery"],
    "priority": "low|normal|high|urgent"
  }
  No separate translation tables — all multilingual and media data lives here.';

COMMENT ON COLUMN public.notes.metadata IS
  'Extensible AI / domain metadata (JSONB). Examples:
  {
    "transcript_confidence": 0.94,
    "extracted_entities": { "item": "tomatoes", "quantity": "2 kg" },
    "recipe": { "name": "...", "ingredients": [], "steps": [] },
    "voice": { "duration_ms": 4200, "model": "gemini-..." },
    "severity": "high"
  }';

-- ---------------------------------------------------------------------------
-- 4. Boards — generic engine (same table, same constraints, no dept logic)
-- ---------------------------------------------------------------------------
COMMENT ON TABLE public.boards IS
  'Department-scoped kanban columns. Identical engine for Kitchen, Bar, Reception, '
  'Housekeeping, and every future department. Only onboarding seed data differs.';

-- ---------------------------------------------------------------------------
-- 5. Generic board seeding (replaces Kitchen-specific function)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_boards_for_department(
  p_organization_id uuid,
  p_department_name text,
  p_boards          jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_department_id uuid;
  v_board         jsonb;
BEGIN
  IF jsonb_typeof(p_boards) <> 'array' THEN
    RAISE EXCEPTION 'p_boards must be a JSON array of board definitions';
  END IF;

  SELECT id INTO v_department_id
  FROM public.departments
  WHERE organization_id = p_organization_id
    AND name = p_department_name
  LIMIT 1;

  IF v_department_id IS NULL THEN
    RAISE EXCEPTION 'Department % not found in organization %', p_department_name, p_organization_id;
  END IF;

  FOR v_board IN SELECT value FROM jsonb_array_elements(p_boards)
  LOOP
    INSERT INTO public.boards (
      organization_id,
      department_id,
      name,
      position,
      icon,
      color
    )
    VALUES (
      p_organization_id,
      v_department_id,
      v_board ->> 'name',
      COALESCE((v_board ->> 'position')::integer, 0),
      COALESCE(v_board ->> 'icon', 'layout-grid'),
      COALESCE(v_board ->> 'color', 'slate')
    )
    ON CONFLICT (organization_id, department_id, name) DO NOTHING;
  END LOOP;
END;
$$;

COMMENT ON FUNCTION public.seed_boards_for_department IS
  'Generic board seeder. Works for any department — pass name + JSON array of board defs.';

-- Default board templates per department name (seed data only, not schema logic)
CREATE OR REPLACE FUNCTION public.default_board_templates(p_department_name text)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_department_name
    WHEN 'Kitchen' THEN '[
      {"name":"To Do",     "position":0, "icon":"check-square",   "color":"blue"},
      {"name":"Shopping",  "position":1, "icon":"shopping-cart",  "color":"indigo"},
      {"name":"Tomorrow",  "position":2, "icon":"calendar",       "color":"cyan"},
      {"name":"Waste",     "position":3, "icon":"trash-2",        "color":"rose"},
      {"name":"Orders",    "position":4, "icon":"clipboard-list", "color":"amber"}
    ]'::jsonb
    WHEN 'Bar' THEN '[
      {"name":"To Do",     "position":0, "icon":"check-square",   "color":"purple"},
      {"name":"Stock",     "position":1, "icon":"package",        "color":"indigo"},
      {"name":"Orders",    "position":2, "icon":"clipboard-list", "color":"amber"}
    ]'::jsonb
    WHEN 'Reception' THEN '[
      {"name":"To Do",     "position":0, "icon":"check-square",   "color":"blue"},
      {"name":"Guests",    "position":1, "icon":"users",          "color":"cyan"},
      {"name":"Handover",  "position":2, "icon":"arrow-right",    "color":"emerald"}
    ]'::jsonb
    WHEN 'Housekeeping' THEN '[
      {"name":"To Do",     "position":0, "icon":"check-square",   "color":"emerald"},
      {"name":"Rooms",     "position":1, "icon":"door-open",      "color":"blue"},
      {"name":"Supplies",  "position":2, "icon":"package",        "color":"indigo"}
    ]'::jsonb
    ELSE '[
      {"name":"To Do",     "position":0, "icon":"check-square",   "color":"slate"}
    ]'::jsonb
  END;
$$;

COMMENT ON FUNCTION public.default_board_templates IS
  'Returns default board seed JSON per department name. Extend when adding new department types.';

-- Replace Kitchen-only seeder with generic orchestrator
CREATE OR REPLACE FUNCTION public.seed_default_boards(p_organization_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dept record;
BEGIN
  -- MVP: seed boards for Kitchen only at org creation.
  -- Other departments use the same engine via seed_boards_for_department() on demand.
  FOR v_dept IN
    SELECT name FROM public.departments
    WHERE organization_id = p_organization_id
      AND name = 'Kitchen'
  LOOP
    PERFORM public.seed_boards_for_department(
      p_organization_id,
      v_dept.name,
      public.default_board_templates(v_dept.name)
    );
  END LOOP;
END;
$$;

-- Update org-creation trigger to use generic seeder
CREATE OR REPLACE FUNCTION public.on_organization_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.seed_default_departments(NEW.id);
  PERFORM public.seed_default_boards(NEW.id);
  RETURN NEW;
END;
$$;

-- Drop superseded Kitchen-specific function
DROP FUNCTION IF EXISTS public.seed_default_kitchen_boards(uuid);

GRANT EXECUTE ON FUNCTION public.seed_boards_for_department(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.default_board_templates(text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Timeline = VIEW over notes (no duplicate storage)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_timeline_visible(p_visibility public.note_visibility)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT p_visibility <> 'private'::public.note_visibility;
$$;

COMMENT ON FUNCTION public.is_timeline_visible IS
  'Returns true when a note should appear in the Timeline feed (any shared visibility).';

CREATE OR REPLACE VIEW public.timeline_notes
WITH (security_invoker = true)
AS
SELECT
  n.id,
  n.board_id,
  n.organization_id,
  n.department_id,
  n.created_by,
  n.title,
  n.content,
  n.visibility,
  n.is_completed,
  n.completed_at,
  n.source_lang,
  n.metadata,
  n.ai_summary,
  n.ai_category,
  n.ai_tags,
  n.created_at,
  n.updated_at,
  -- Cross-department share: org-wide or explicitly shared departments
  (
    n.visibility = 'selected_departments'::public.note_visibility
    OR n.visibility = 'organization'::public.note_visibility
  ) AS is_cross_department,
  EXISTS (
    SELECT 1
    FROM public.note_visible_departments nvd
    WHERE nvd.note_id = n.id
      AND nvd.department_id = public.get_my_department_id()
  ) AS shared_with_my_department
FROM public.notes n
WHERE public.is_timeline_visible(n.visibility);

COMMENT ON VIEW public.timeline_notes IS
  'Timeline feed — a filtered projection of notes, not a separate table.
  Includes every non-private note. RLS on notes applies via security_invoker.
  Query example:
    SELECT * FROM timeline_notes
    WHERE organization_id = get_my_organization_id()
    ORDER BY created_at DESC;';

-- ---------------------------------------------------------------------------
-- 7. Indexes for timeline + AI queries
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_notes_timeline_feed
  ON public.notes (organization_id, created_at DESC)
  WHERE visibility <> 'private';

CREATE INDEX IF NOT EXISTS idx_notes_ai_category
  ON public.notes (organization_id, ai_category)
  WHERE ai_category IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notes_ai_tags
  ON public.notes USING gin (ai_tags);

CREATE INDEX IF NOT EXISTS idx_notes_content_gin
  ON public.notes USING gin (content jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_note_visible_departments_note_id
  ON public.note_visible_departments (note_id);
