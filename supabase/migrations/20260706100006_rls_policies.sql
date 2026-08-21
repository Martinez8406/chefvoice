-- =============================================================================
-- ChefOS — Row Level Security Policies
-- Tenant isolation: users only access their own organization's data
-- Department filtering prepared for cross-department visibility rules
-- =============================================================================

-- Enable RLS on all tables
ALTER TABLE public.organizations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boards               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_visible_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events      ENABLE ROW LEVEL SECURITY;

-- Force RLS even for table owner (defense in depth)
ALTER TABLE public.organizations        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.departments          FORCE ROW LEVEL SECURITY;
ALTER TABLE public.profiles             FORCE ROW LEVEL SECURITY;
ALTER TABLE public.boards               FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notes                FORCE ROW LEVEL SECURITY;
ALTER TABLE public.note_visible_departments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events      FORCE ROW LEVEL SECURITY;

-- ===========================================================================
-- ORGANIZATIONS
-- ===========================================================================

CREATE POLICY "organizations_select_own"
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (id = public.get_my_organization_id());

CREATE POLICY "organizations_update_owner_admin"
  ON public.organizations
  FOR UPDATE
  TO authenticated
  USING (
    id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  )
  WITH CHECK (
    id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  );

-- Insert only during onboarding (user has no profile yet)
CREATE POLICY "organizations_insert_onboarding"
  ON public.organizations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()
    )
  );

CREATE POLICY "organizations_delete_owner"
  ON public.organizations
  FOR DELETE
  TO authenticated
  USING (
    id = public.get_my_organization_id()
    AND public.get_my_role() = 'owner'
  );

-- ===========================================================================
-- DEPARTMENTS
-- ===========================================================================

CREATE POLICY "departments_select_own_org"
  ON public.departments
  FOR SELECT
  TO authenticated
  USING (organization_id = public.get_my_organization_id());

CREATE POLICY "departments_insert_admin"
  ON public.departments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  );

CREATE POLICY "departments_update_admin"
  ON public.departments
  FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  )
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  );

CREATE POLICY "departments_delete_admin"
  ON public.departments
  FOR DELETE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  );

-- ===========================================================================
-- PROFILES
-- ===========================================================================

CREATE POLICY "profiles_select_own_org"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (organization_id = public.get_my_organization_id());

CREATE POLICY "profiles_update_self_or_admin"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND (
      auth_user_id = auth.uid()
      OR public.has_min_role('admin')
    )
  )
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND (
      auth_user_id = auth.uid()
      OR public.has_min_role('admin')
    )
  );

-- Insert via onboarding function or admin invite
CREATE POLICY "profiles_insert_admin"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND (
      -- First profile during onboarding (no existing profile for this user)
      NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()
      )
      OR public.has_min_role('admin')
    )
  );

CREATE POLICY "profiles_delete_admin"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
    AND auth_user_id != auth.uid()  -- cannot delete yourself
  );

-- ===========================================================================
-- BOARDS
-- ===========================================================================

CREATE POLICY "boards_select_own_org"
  ON public.boards
  FOR SELECT
  TO authenticated
  USING (organization_id = public.get_my_organization_id());

-- Managers can manage boards in their department; admins manage all
CREATE POLICY "boards_insert_manager"
  ON public.boards
  FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND (
      public.has_min_role('admin')
      OR (
        public.has_min_role('manager')
        AND department_id = public.get_my_department_id()
      )
    )
  );

CREATE POLICY "boards_update_manager"
  ON public.boards
  FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND (
      public.has_min_role('admin')
      OR (
        public.has_min_role('manager')
        AND department_id = public.get_my_department_id()
      )
    )
  )
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND (
      public.has_min_role('admin')
      OR (
        public.has_min_role('manager')
        AND department_id = public.get_my_department_id()
      )
    )
  );

CREATE POLICY "boards_delete_admin"
  ON public.boards
  FOR DELETE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND public.has_min_role('admin')
  );

-- ===========================================================================
-- NOTES
-- ===========================================================================

CREATE POLICY "notes_select_visibility"
  ON public.notes
  FOR SELECT
  TO authenticated
  USING (
    public.can_view_note(id, organization_id, department_id, created_by, visibility)
  );

CREATE POLICY "notes_insert_member"
  ON public.notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND (
      -- Members can create notes on boards in their department
      department_id = public.get_my_department_id()
      OR public.has_min_role('admin')
    )
  );

CREATE POLICY "notes_update_author_or_manager"
  ON public.notes
  FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND (
      created_by = public.get_my_profile_id()
      OR public.has_min_role('manager')
    )
  )
  WITH CHECK (
    organization_id = public.get_my_organization_id()
  );

CREATE POLICY "notes_delete_author_or_admin"
  ON public.notes
  FOR DELETE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND (
      created_by = public.get_my_profile_id()
      OR public.has_min_role('admin')
    )
  );

-- ===========================================================================
-- NOTE_VISIBLE_DEPARTMENTS
-- ===========================================================================

CREATE POLICY "note_visible_departments_select_own_org"
  ON public.note_visible_departments
  FOR SELECT
  TO authenticated
  USING (organization_id = public.get_my_organization_id());

CREATE POLICY "note_visible_departments_insert_author_or_manager"
  ON public.note_visible_departments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.get_my_organization_id()
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id
        AND n.organization_id = public.get_my_organization_id()
        AND (
          n.created_by = public.get_my_profile_id()
          OR public.has_min_role('manager')
        )
    )
  );

CREATE POLICY "note_visible_departments_delete_author_or_manager"
  ON public.note_visible_departments
  FOR DELETE
  TO authenticated
  USING (
    organization_id = public.get_my_organization_id()
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id
        AND (
          n.created_by = public.get_my_profile_id()
          OR public.has_min_role('manager')
        )
    )
  );

-- ===========================================================================
-- TIMELINE_EVENTS (future)
-- ===========================================================================

CREATE POLICY "timeline_select_own_org"
  ON public.timeline_events
  FOR SELECT
  TO authenticated
  USING (organization_id = public.get_my_organization_id());

CREATE POLICY "timeline_insert_member"
  ON public.timeline_events
  FOR INSERT
  TO authenticated
  WITH CHECK (organization_id = public.get_my_organization_id());

-- ===========================================================================
-- Grant execute on onboarding functions to authenticated users
-- ===========================================================================
GRANT EXECUTE ON FUNCTION public.create_organization_with_owner(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_user_to_organization(uuid, text, uuid, public.user_role, text) TO authenticated;

-- Helper functions used indirectly by RLS (no direct client calls needed)
GRANT EXECUTE ON FUNCTION public.get_my_profile_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_organization_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_department_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_min_role(public.user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_note(uuid, uuid, uuid, uuid, public.note_visibility) TO authenticated;
