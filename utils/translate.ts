import { Language, LocalizedText } from '../types';
import { normalizeLocalizedText } from './localization';
import { callGemini } from './geminiApi';

function fallbackText(text: string): LocalizedText {
  return { pl: text, en: text, ua: text };
}

export type NoteTranslationRequest = {
  noteId: string;
  content: string;
  item?: string;
  reason?: string;
};

export type NoteTranslationResult = {
  noteId: string;
  content: LocalizedText;
  item?: LocalizedText;
  reason?: LocalizedText;
};

function fallbackResults(notes: NoteTranslationRequest[]): NoteTranslationResult[] {
  return notes.map((note) => ({
    noteId: note.noteId,
    content: fallbackText(note.content.trim()),
    item: note.item ? fallbackText(note.item.trim()) : undefined,
    reason: note.reason ? fallbackText(note.reason.trim()) : undefined,
  }));
}

async function translateOnServer(
  notes: NoteTranslationRequest[],
  sourceLang: Language,
): Promise<NoteTranslationResult[] | null> {
  try {
    const result = await callGemini<{ translations?: NoteTranslationResult[] }>({
      action: 'translate',
      sourceLang,
      notes,
    });
    if (!Array.isArray(result.translations)) return null;
    return notes.map((note, index) => {
      const entry = result.translations?.find((item) => item.noteId === note.noteId) || result.translations?.[index];
      return {
        noteId: note.noteId,
        content: normalizeLocalizedText(entry?.content, note.content.trim()),
        item: note.item ? normalizeLocalizedText(entry?.item, note.item.trim()) : undefined,
        reason: note.reason ? normalizeLocalizedText(entry?.reason, note.reason.trim()) : undefined,
      };
    });
  } catch {
    console.error('Translation failed, using source text for all languages');
    return null;
  }
}

export async function translateText(text: string, sourceLang: Language): Promise<LocalizedText> {
  const trimmed = text.trim();
  if (!trimmed) return { pl: '', en: '', ua: '' };

  const translated = await translateOnServer([{ noteId: 'text', content: trimmed }], sourceLang);
  return translated?.[0]?.content || fallbackText(trimmed);
}

export async function translateNoteFields(
  content: string,
  sourceLang: Language,
  metadata?: {
    item?: string;
    reason?: string;
  },
): Promise<{
  content: LocalizedText;
  metadata?: {
    item?: LocalizedText;
    reason?: LocalizedText;
  };
}> {
  const translated = await translateOnServer([{
    noteId: 'note',
    content: content.trim(),
    item: metadata?.item,
    reason: metadata?.reason,
  }], sourceLang);

  if (!translated) {
    return {
      content: fallbackText(content.trim()),
      metadata: {
        item: metadata?.item ? fallbackText(metadata.item.trim()) : undefined,
        reason: metadata?.reason ? fallbackText(metadata.reason.trim()) : undefined,
      },
    };
  }

  return {
    content: translated[0].content,
    metadata: {
      item: translated[0].item,
      reason: translated[0].reason,
    },
  };
}

export async function translateNotesBatch(
  notes: NoteTranslationRequest[],
  sourceLang: Language,
): Promise<NoteTranslationResult[]> {
  if (notes.length === 0) return [];
  const translated = await translateOnServer(notes, sourceLang);
  return translated || fallbackResults(notes);
}
