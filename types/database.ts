/**
 * ChefOS Database Types
 *
 * Regenerate after applying migrations:
 *   supabase gen types typescript --linked > types/database.ts
 *
 * This file provides a manual stub until `supabase db push` is run.
 */

export type UserRole = 'owner' | 'admin' | 'manager' | 'member';

export type NoteVisibility =
  | 'private'
  | 'department'
  | 'selected_departments'
  | 'organization';

export type OrganizationStatus =
  | 'active'
  | 'trial'
  | 'suspended'
  | 'archived';

export type NotePriority = 'low' | 'normal' | 'high' | 'urgent';

export type AttachmentType = 'image' | 'pdf' | 'recipe' | 'audio' | 'file';

export interface NoteAttachment {
  id: string;
  type: AttachmentType;
  url: string;
  name: string;
  mime_type: string;
  size_bytes?: number;
  thumbnail_url?: string;
  metadata?: Record<string, unknown>;
}

export interface NoteContent {
  original: string;
  translations: Record<string, string>;
  attachments: NoteAttachment[];
  tags: string[];
  priority: NotePriority;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  status: OrganizationStatus;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  organization_id: string;
  name: string;
  icon: string;
  color: string;
  position: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  auth_user_id: string;
  organization_id: string;
  department_id: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  is_active: boolean;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Board {
  id: string;
  organization_id: string;
  department_id: string;
  name: string;
  position: number;
  icon: string;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  board_id: string;
  organization_id: string;
  department_id: string;
  created_by: string | null;
  title: string;
  content: NoteContent;
  visibility: NoteVisibility;
  is_completed: boolean;
  completed_at: string | null;
  source_lang: string | null;
  metadata: Record<string, unknown>;
  ai_summary: string | null;
  ai_category: string | null;
  ai_tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineNote extends Note {
  is_cross_department: boolean;
  shared_with_my_department: boolean;
}

export interface Database {
  public: {
    Tables: {
      organizations: {
        Row: Organization;
        Insert: Omit<Organization, 'id' | 'created_at' | 'updated_at' | 'slug'> & {
          id?: string;
          slug?: string;
        };
        Update: Partial<Organization>;
      };
      departments: {
        Row: Department;
        Insert: Omit<Department, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Department>;
      };
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Profile>;
      };
      boards: {
        Row: Board;
        Insert: Omit<Board, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Board>;
      };
      notes: {
        Row: Note;
        Insert: Omit<Note, 'id' | 'created_at' | 'updated_at' | 'completed_at' | 'ai_summary' | 'ai_category' | 'ai_tags'> & {
          ai_summary?: string | null;
          ai_category?: string | null;
          ai_tags?: string[] | null;
        };
        Update: Partial<Note>;
      };
    };
    Views: {
      timeline_notes: {
        Row: TimelineNote;
      };
    };
    Functions: {
      create_organization_with_owner: {
        Args: {
          p_org_name: string;
          p_full_name?: string;
          p_department_name?: string;
        };
        Returns: {
          organization_id: string;
          department_id: string;
          profile_id: string;
        };
      };
      add_user_to_organization: {
        Args: {
          p_organization_id: string;
          p_email: string;
          p_department_id: string;
          p_role?: UserRole;
          p_full_name?: string;
        };
        Returns: string;
      };
      seed_boards_for_department: {
        Args: {
          p_organization_id: string;
          p_department_name: string;
          p_boards: Array<{ name: string; position?: number; icon?: string; color?: string }>;
        };
        Returns: void;
      };
      default_board_templates: {
        Args: { p_department_name: string };
        Returns: Array<{ name: string; position: number; icon: string; color: string }>;
      };
    };
    Enums: {
      user_role: UserRole;
      note_visibility: NoteVisibility;
      organization_status: OrganizationStatus;
    };
  };
}
