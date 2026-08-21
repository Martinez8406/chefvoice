-- =============================================================================
-- ChefOS — Helper Functions (SECURITY DEFINER)
-- Used by RLS policies and application logic
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Timestamp maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Auto-set completed_at when note is marked complete
CREATE OR REPLACE FUNCTION public.set_note_completed_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_completed = true AND (OLD IS NULL OR OLD.is_completed = false) THEN
    NEW.completed_at = now();
  ELSIF NEW.is_completed = false THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Auth context helpers (read current user's profile context)
-- All are STABLE + SECURITY DEFINER to bypass RLS when reading own profile
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_department_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT department_id
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

-- Role hierarchy check: does current user have at least the required role?
CREATE OR REPLACE FUNCTION public.has_min_role(required public.user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE public.get_my_role()
    WHEN 'owner'   THEN true
    WHEN 'admin'   THEN required IN ('admin', 'manager', 'member')
    WHEN 'manager' THEN required IN ('manager', 'member')
    WHEN 'member'  THEN required = 'member'
    ELSE false
  END;
$$;

-- ---------------------------------------------------------------------------
-- Note visibility check (used in RLS SELECT policy)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_view_note(
  p_note_id uuid,
  p_organization_id uuid,
  p_department_id uuid,
  p_created_by uuid,
  p_visibility public.note_visibility
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    -- Must be in same organization
    p_organization_id = public.get_my_organization_id()
    AND (
      -- Owners and admins see everything in their org
      public.get_my_role() IN ('owner', 'admin')
      -- Organization-wide visibility
      OR p_visibility = 'organization'
      -- Department visibility
      OR (
        p_visibility = 'department'
        AND p_department_id = public.get_my_department_id()
      )
      -- Private: only creator
      OR (
        p_visibility = 'private'
        AND p_created_by = public.get_my_profile_id()
      )
      -- Selected departments: check junction table
      OR (
        p_visibility = 'selected_departments'
        AND EXISTS (
          SELECT 1
          FROM public.note_visible_departments nvd
          WHERE nvd.note_id = p_note_id
            AND nvd.department_id = public.get_my_department_id()
        )
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- Denormalization guards: keep organization_id consistent on child rows
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_board_org_consistency()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  SELECT organization_id INTO v_org_id
  FROM public.departments
  WHERE id = NEW.department_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Department % not found', NEW.department_id;
  END IF;

  NEW.organization_id = v_org_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_note_org_consistency()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_board_org_id uuid;
  v_board_dept_id uuid;
BEGIN
  SELECT organization_id, department_id
  INTO v_board_org_id, v_board_dept_id
  FROM public.boards
  WHERE id = NEW.board_id;

  IF v_board_org_id IS NULL THEN
    RAISE EXCEPTION 'Board % not found', NEW.board_id;
  END IF;

  NEW.organization_id = v_board_org_id;

  -- Default department_id from board if not explicitly set
  IF NEW.department_id IS NULL THEN
    NEW.department_id = v_board_dept_id;
  END IF;

  -- Default created_by to current profile
  IF NEW.created_by IS NULL THEN
    NEW.created_by = public.get_my_profile_id();
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_note_visible_dept_org()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_note_org_id uuid;
  v_dept_org_id uuid;
BEGIN
  SELECT organization_id INTO v_note_org_id
  FROM public.notes
  WHERE id = NEW.note_id;

  SELECT organization_id INTO v_dept_org_id
  FROM public.departments
  WHERE id = NEW.department_id;

  IF v_note_org_id IS NULL OR v_dept_org_id IS NULL THEN
    RAISE EXCEPTION 'Invalid note or department reference';
  END IF;

  IF v_note_org_id != v_dept_org_id THEN
    RAISE EXCEPTION 'Note and department must belong to the same organization';
  END IF;

  NEW.organization_id = v_note_org_id;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Referential integrity validators (CHECK constraints cannot use subqueries)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_profile_department()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.department_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.departments d
      WHERE d.id = NEW.department_id
        AND d.organization_id = NEW.organization_id
    ) THEN
      RAISE EXCEPTION 'Department must belong to the same organization as profile';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_board_department()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.departments d
    WHERE d.id = NEW.department_id
      AND d.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Board department must belong to the same organization';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_note_references()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.boards b
    WHERE b.id = NEW.board_id
      AND b.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Note board must belong to the same organization';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.departments d
    WHERE d.id = NEW.department_id
      AND d.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Note department must belong to the same organization';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Organization slug generator (unique, URL-safe)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_organization_slug(p_name text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_base text;
  v_slug text;
  v_suffix integer := 0;
BEGIN
  v_base := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g'));
  v_base := trim(both '-' from v_base);

  IF v_base = '' THEN
    v_base := 'organization';
  END IF;

  v_slug := v_base;

  WHILE EXISTS (SELECT 1 FROM public.organizations WHERE slug = v_slug) LOOP
    v_suffix := v_suffix + 1;
    v_slug := v_base || '-' || v_suffix;
  END LOOP;

  RETURN v_slug;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_organization_slug()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.slug IS NULL OR trim(NEW.slug) = '' THEN
    NEW.slug := public.generate_organization_slug(NEW.name);
  ELSE
    NEW.slug := lower(trim(NEW.slug));
  END IF;
  RETURN NEW;
END;
$$;
