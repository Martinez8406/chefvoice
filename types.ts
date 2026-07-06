
export enum NoteType {
  ALERT = 'ALERT',
  WASTE = 'WASTE',
  ORDER = 'ORDER',
  PRODUCTION = 'PRODUCTION',
  TOMORROW = 'TOMORROW'
}

export type Language = 'pl' | 'en' | 'ua';

export type LocalizedText = Record<Language, string>;

export interface TabConfig {
  id: string;
  title: string | LocalizedText;
  iconName: 'alert' | 'tomorrow' | 'waste' | 'order' | 'production' | 'custom';
  color: 'blue' | 'rose' | 'amber' | 'indigo' | 'emerald' | 'purple' | 'cyan' | 'orange';
  isVisible: boolean;
}

export interface KitchenNote {
  id: string;
  type: NoteType | string;
  content: LocalizedText;
  sourceLang?: Language;
  timestamp: Date | string;
  metadata?: {
    severity?: 'low' | 'medium' | 'high';
    quantity?: string;
    item?: LocalizedText | string;
    reason?: LocalizedText | string;
  };
}

export type NewKitchenNote = {
  type: NoteType | string;
  content: string;
  metadata?: {
    severity?: 'low' | 'medium' | 'high';
    quantity?: string;
    item?: string;
    reason?: string;
  };
};

export interface AppState {
  notes: KitchenNote[];
  history: KitchenNote[];
  isRecording: boolean;
  status: 'idle' | 'connecting' | 'listening' | 'processing' | 'error';
  language: Language;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAdminView: boolean;
  isHistoryView: boolean;
  isSettingsView?: boolean;
  whitelist: string[];
  currentUserEmail: string | null;
}
