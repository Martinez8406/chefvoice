import { KitchenNote, Language, LocalizedText, TabConfig } from '../types';

export const LANGUAGES: Language[] = ['pl', 'en', 'ua'];

export function getLocalizedText(text: LocalizedText | string | undefined, lang: Language): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return text[lang] || text.pl || text.en || text.ua || '';
}

export function localizedTextMatches(text: LocalizedText | string | undefined, query: string): boolean {
  if (!text || !query.trim()) return !query.trim();
  const q = query.toLowerCase();
  if (typeof text === 'string') return text.toLowerCase().includes(q);
  return LANGUAGES.some((lang) => text[lang]?.toLowerCase().includes(q));
}

export function immediateLocalizedText(text: string): LocalizedText {
  const trimmed = text.trim();
  return { pl: trimmed, en: trimmed, ua: trimmed };
}

export function sourceOnlyLocalizedText(text: string, sourceLang: Language): LocalizedText {
  const trimmed = text.trim();
  return {
    pl: sourceLang === 'pl' ? trimmed : '',
    en: sourceLang === 'en' ? trimmed : '',
    ua: sourceLang === 'ua' ? trimmed : '',
  };
}

export function normalizeLocalizedText(value: unknown, fallback = ''): LocalizedText {
  if (!value) {
    return { pl: fallback, en: fallback, ua: fallback };
  }
  if (typeof value === 'string') {
    return { pl: value, en: value, ua: value };
  }
  if (typeof value === 'object') {
    const record = value as Partial<LocalizedText>;
    const base = record.pl || record.en || record.ua || fallback;
    return {
      pl: record.pl || base,
      en: record.en || base,
      ua: record.ua || base,
    };
  }
  return { pl: fallback, en: fallback, ua: fallback };
}

export function isCustomTabId(id: string): boolean {
  return id.startsWith('CUSTOM_');
}

export function migrateTabConfig(tab: TabConfig): TabConfig {
  if (!isCustomTabId(tab.id) || typeof tab.title === 'object') {
    return tab;
  }
  return {
    ...tab,
    title: normalizeLocalizedText(tab.title),
  };
}

export function migrateNotes(notes: KitchenNote[]): KitchenNote[] {
  return notes.map((note) => ({
    ...note,
    content: normalizeLocalizedText(note.content),
    metadata: note.metadata
      ? {
          ...note.metadata,
          item: note.metadata.item ? normalizeLocalizedText(note.metadata.item) : undefined,
          reason: note.metadata.reason ? normalizeLocalizedText(note.metadata.reason) : undefined,
        }
      : undefined,
  }));
}

export function getTabTitleVariants(tab: TabConfig): string[] {
  if (typeof tab.title === 'object') {
    return LANGUAGES.map((lang) => tab.title[lang]).filter(Boolean);
  }
  return [tab.title];
}
