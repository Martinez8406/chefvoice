-- =============================================================================
-- ChefOS — Default Data Seeding
-- Auto-creates departments and Kitchen boards when an organization is created
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Seed default departments for a new organization
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_default_departments(p_organization_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.departments (organization_id, name, icon, color, position)
  VALUES
    (p_organization_id, 'Kitchen',       'chef-hat',       'orange',  0),
    (p_organization_id, 'Restaurant',    'utensils',       'rose',    1),
    (p_organization_id, 'Reception',     'concierge-bell', 'blue',    2),
    (p_organization_id, 'Bar',           'wine',           'purple',  3),
    (p_organization_id, 'Housekeeping',  'sparkles',       'emerald', 4),
    (p_organization_id, 'Management',    'briefcase',      'amber',   5);
END;
$$;

-- ---------------------------------------------------------------------------
-- Seed default Kitchen boards
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_default_kitchen_boards(p_organization_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kitchen_id uuid;
BEGIN
  SELECT id INTO v_kitchen_id
  FROM public.departments
  WHERE organization_id = p_organization_id
    AND name = 'Kitchen'
  LIMIT 1;

  IF v_kitchen_id IS NULL THEN
    RAISE EXCEPTION 'Kitchen department not found for organization %', p_organization_id;
  END IF;

  INSERT INTO public.boards (organization_id, department_id, name, position, icon, color)
  VALUES
    (p_organization_id, v_kitchen_id, 'To Do',     0, 'check-square', 'blue'),
    (p_organization_id, v_kitchen_id, 'Shopping',  1, 'shopping-cart', 'indigo'),
    (p_organization_id, v_kitchen_id, 'Tomorrow',  2, 'calendar',      'cyan'),
    (p_organization_id, v_kitchen_id, 'Waste',     3, 'trash-2',       'rose'),
    (p_organization_id, v_kitchen_id, 'Orders',    4, 'clipboard-list','amber');
END;
$$;

-- ---------------------------------------------------------------------------
-- Trigger: after organization insert → seed defaults
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.on_organization_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.seed_default_departments(NEW.id);
  PERFORM public.seed_default_kitchen_boards(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_organization_created
  AFTER INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.on_organization_created();

-- ---------------------------------------------------------------------------
-- Onboarding: create organization + owner profile in one transaction
-- Called from app after auth.signUp() or first login
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_organization_with_owner(
  p_org_name text,
  p_full_name text DEFAULT '',
  p_department_name text DEFAULT 'Kitchen'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_user_email text;
  v_org_id uuid;
  v_dept_id uuid;
  v_profile_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Prevent duplicate org creation per user
  IF EXISTS (
    SELECT 1 FROM public.profiles WHERE auth_user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User already belongs to an organization';
  END IF;

  SELECT email INTO v_user_email
  FROM auth.users
  WHERE id = v_user_id;

  -- Create organization (trigger seeds departments + kitchen boards)
  INSERT INTO public.organizations (name, slug)
  VALUES (trim(p_org_name), public.generate_organization_slug(trim(p_org_name)))
  RETURNING id INTO v_org_id;

  -- Resolve target department for owner
  SELECT id INTO v_dept_id
  FROM public.departments
  WHERE organization_id = v_org_id
    AND name = p_department_name
  LIMIT 1;

  IF v_dept_id IS NULL THEN
    SELECT id INTO v_dept_id
    FROM public.departments
    WHERE organization_id = v_org_id
    ORDER BY position
    LIMIT 1;
  END IF;

  -- Create owner profile
  INSERT INTO public.profiles (
    auth_user_id,
    organization_id,
    department_id,
    full_name,
    email,
    role
  )
  VALUES (
    v_user_id,
    v_org_id,
    v_dept_id,
    COALESCE(NULLIF(trim(p_full_name), ''), split_part(v_user_email, '@', 1)),
    v_user_email,
    'owner'
  )
  RETURNING id INTO v_profile_id;

  RETURN jsonb_build_object(
    'organization_id', v_org_id,
    'department_id', v_dept_id,
    'profile_id', v_profile_id
  );
END;
$$;

COMMENT ON FUNCTION public.create_organization_with_owner IS
  'Primary onboarding entry point. Creates org, seeds defaults, and links the authenticated user as owner.';

-- ---------------------------------------------------------------------------
-- Invite flow preparation: add user to existing organization
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_user_to_organization(
  p_organization_id uuid,
  p_email text,
  p_department_id uuid,
  p_role public.user_role DEFAULT 'member',
  p_full_name text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_user_id uuid;
  v_profile_id uuid;
BEGIN
  -- Only owner/admin can invite
  IF NOT public.has_min_role('admin') THEN
    RAISE EXCEPTION 'Insufficient permissions';
  END IF;

  IF public.get_my_organization_id() != p_organization_id THEN
    RAISE EXCEPTION 'Cannot add users to another organization';
  END IF;

  SELECT id INTO v_auth_user_id
  FROM auth.users
  WHERE email = lower(trim(p_email))
  LIMIT 1;

  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'User must sign up first before being added to organization';
  END IF;

  INSERT INTO public.profiles (
    auth_user_id,
    organization_id,
    department_id,
    full_name,
    email,
    role
  )
  VALUES (
    v_auth_user_id,
    p_organization_id,
    p_department_id,
    COALESCE(NULLIF(trim(p_full_name), ''), split_part(p_email, '@', 1)),
    lower(trim(p_email)),
    p_role
  )
  RETURNING id INTO v_profile_id;

  RETURN v_profile_id;
END;
$$;
