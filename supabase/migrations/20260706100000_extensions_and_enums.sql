-- =============================================================================
-- ChefOS — Extensions & Enums
-- Multi-tenant SaaS database for restaurants and hotels
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

-- User roles within an organization (hierarchical permissions)
CREATE TYPE public.user_role AS ENUM (
  'owner',    -- Full control, billing, can delete org
  'admin',    -- Manage users, departments, boards, all notes
  'manager',  -- Manage department boards and notes, invite users
  'member'    -- Create/edit own notes, view per visibility rules
);

-- Note visibility scope (cross-department sharing)
CREATE TYPE public.note_visibility AS ENUM (
  'private',              -- Only creator can see
  'department',           -- All members of note's department
  'selected_departments', -- Explicitly shared departments (junction table)
  'organization'          -- Everyone in the organization
);

-- Organization lifecycle (future billing / suspension support)
CREATE TYPE public.organization_status AS ENUM (
  'active',
  'trial',
  'suspended',
  'archived'
);
