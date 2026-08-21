-- =============================================================================
-- ChefOS — Indexes
-- Optimized for multi-tenant queries at scale (thousands of organizations)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX idx_organizations_slug ON public.organizations (slug);
CREATE INDEX idx_organizations_status ON public.organizations (status);
CREATE INDEX idx_organizations_created_at ON public.organizations (created_at DESC);

-- ---------------------------------------------------------------------------
-- departments
-- ---------------------------------------------------------------------------
CREATE INDEX idx_departments_organization_id ON public.departments (organization_id);
CREATE INDEX idx_departments_created_at ON public.departments (created_at DESC);
CREATE INDEX idx_departments_org_position ON public.departments (organization_id, position);

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
CREATE INDEX idx_profiles_organization_id ON public.profiles (organization_id);
CREATE INDEX idx_profiles_department_id ON public.profiles (department_id);
CREATE INDEX idx_profiles_auth_user_id ON public.profiles (auth_user_id);
CREATE INDEX idx_profiles_created_at ON public.profiles (created_at DESC);
CREATE INDEX idx_profiles_org_role ON public.profiles (organization_id, role);
CREATE INDEX idx_profiles_org_department ON public.profiles (organization_id, department_id)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- boards
-- ---------------------------------------------------------------------------
CREATE INDEX idx_boards_organization_id ON public.boards (organization_id);
CREATE INDEX idx_boards_department_id ON public.boards (department_id);
CREATE INDEX idx_boards_created_at ON public.boards (created_at DESC);
CREATE INDEX idx_boards_dept_position ON public.boards (department_id, position)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- notes (hottest table — composite indexes for board views)
-- ---------------------------------------------------------------------------
CREATE INDEX idx_notes_organization_id ON public.notes (organization_id);
CREATE INDEX idx_notes_department_id ON public.notes (department_id);
CREATE INDEX idx_notes_board_id ON public.notes (board_id);
CREATE INDEX idx_notes_created_by ON public.notes (created_by);
CREATE INDEX idx_notes_created_at ON public.notes (created_at DESC);
CREATE INDEX idx_notes_updated_at ON public.notes (updated_at DESC);

-- Primary dashboard query: open notes on a board, newest first
CREATE INDEX idx_notes_board_open ON public.notes (board_id, created_at DESC)
  WHERE is_completed = false;

-- Department inbox: notes visible to a department
CREATE INDEX idx_notes_dept_open ON public.notes (department_id, created_at DESC)
  WHERE is_completed = false;

-- Organization-wide activity feed
CREATE INDEX idx_notes_org_activity ON public.notes (organization_id, updated_at DESC);

-- Visibility-filtered queries (RLS helper)
CREATE INDEX idx_notes_visibility ON public.notes (organization_id, visibility);

-- ---------------------------------------------------------------------------
-- note_visible_departments
-- ---------------------------------------------------------------------------
CREATE INDEX idx_note_visible_departments_department_id
  ON public.note_visible_departments (department_id);
CREATE INDEX idx_note_visible_departments_organization_id
  ON public.note_visible_departments (organization_id);

-- ---------------------------------------------------------------------------
-- timeline_events (future)
-- ---------------------------------------------------------------------------
CREATE INDEX idx_timeline_events_organization_id ON public.timeline_events (organization_id);
CREATE INDEX idx_timeline_events_department_id ON public.timeline_events (department_id);
CREATE INDEX idx_timeline_events_created_at ON public.timeline_events (created_at DESC);
CREATE INDEX idx_timeline_events_org_created ON public.timeline_events (organization_id, created_at DESC);
