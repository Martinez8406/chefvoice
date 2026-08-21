-- =============================================================================
-- ChefOS — Triggers
-- =============================================================================

-- updated_at triggers
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_boards_updated_at
  BEFORE UPDATE ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Note completion timestamp
CREATE TRIGGER trg_notes_completed_at
  BEFORE INSERT OR UPDATE OF is_completed ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.set_note_completed_at();

-- Denormalization / consistency triggers
CREATE TRIGGER trg_organizations_set_slug
  BEFORE INSERT ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_organization_slug();

CREATE TRIGGER trg_boards_enforce_org
  BEFORE INSERT OR UPDATE OF department_id ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.enforce_board_org_consistency();

CREATE TRIGGER trg_notes_enforce_org
  BEFORE INSERT OR UPDATE OF board_id ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_note_org_consistency();

CREATE TRIGGER trg_note_visible_dept_enforce_org
  BEFORE INSERT OR UPDATE ON public.note_visible_departments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_note_visible_dept_org();

-- Referential integrity validators
CREATE TRIGGER trg_profiles_validate_department
  BEFORE INSERT OR UPDATE OF department_id, organization_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_department();

CREATE TRIGGER trg_boards_validate_department
  BEFORE INSERT OR UPDATE OF department_id, organization_id ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.validate_board_department();

CREATE TRIGGER trg_notes_validate_references
  BEFORE INSERT OR UPDATE OF board_id, department_id, organization_id ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.validate_note_references();
