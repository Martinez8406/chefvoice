import { GoogleGenAI } from '@google/genai';
import { Language, LocalizedText } from '../types';
import { normalizeLocalizedText } from './localization';

const LANG_NAMES: Record<Language, string> = {
  pl: 'Polish',
  en: 'English',
  ua: 'Ukrainian',
};

const MODEL = 'gemini-3.5-flash';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY || '';
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function fallbackText(text: string): LocalizedText {
  return { pl: text, en: text, ua: text };
}

async function requestTranslations(
  fields: Record<string, string>,
  sourceLang: Language,
): Promise<Record<string, LocalizedText>> {
  const ai = getAiClient();
  const entries = Object.entries(fields).filter(([, value]) => value.trim());

  if (entries.length === 0) {
    return Object.fromEntries(
      Object.keys(fields).map((key) => [key, { pl: '', en: '', ua: '' }]),
    );
  }

  if (!ai) {
    return Object.fromEntries(entries.map(([key, value]) => [key, fallbackText(value)]));
  }

  const payload = Object.fromEntries(entries);
  const fieldList = entries.map(([key]) => key).join(', ');

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{
        parts: [{
          text: `You translate short kitchen notes from ${LANG_NAMES[sourceLang]} into Polish (pl), English (en), and Ukrainian (ua).

Return ONLY valid JSON. Top-level keys: ${fieldList}.
Each key maps to an object with keys "pl", "en", "ua".
Keep numbers, units (kg, l, pcs), and common product names natural for professional kitchens.
Do not add explanations.

Input JSON:
${JSON.stringify(payload)}`,
        }],
      }],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text?.trim();
    if (!raw) throw new Error('Empty translation response');

    const parsed = JSON.parse(raw) as Record<string, Partial<LocalizedText>>;
    const result: Record<string, LocalizedText> = {};

    for (const [key, sourceValue] of entries) {
      result[key] = normalizeLocalizedText(parsed[key], sourceValue);
    }

    return result;
  } catch (err) {
    console.error('Translation failed, using source text for all languages:', err);
    return Object.fromEntries(entries.map(([key, value]) => [key, fallbackText(value)]));
  }
}

export async function translateText(text: string, sourceLang: Language): Promise<LocalizedText> {
  const trimmed = text.trim();
  if (!trimmed) return { pl: '', en: '', ua: '' };

  const result = await requestTranslations({ text: trimmed }, sourceLang);
  return result.text || fallbackText(trimmed);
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
  const fields: Record<string, string> = { content: content.trim() };
  if (metadata?.item?.trim()) fields.item = metadata.item.trim();
  if (metadata?.reason?.trim()) fields.reason = metadata.reason.trim();

  const translated = await requestTranslations(fields, sourceLang);

  return {
    content: translated.content || fallbackText(content.trim()),
    metadata: {
      item: metadata?.item ? translated.item : undefined,
      reason: metadata?.reason ? translated.reason : undefined,
    },
  };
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

export async function translateNotesBatch(
  notes: NoteTranslationRequest[],
  sourceLang: Language,
): Promise<NoteTranslationResult[]> {
  if (notes.length === 0) return [];

  if (notes.length === 1) {
    const [note] = notes;
    const translated = await translateNoteFields(note.content, sourceLang, {
      item: note.item,
      reason: note.reason,
    });
    return [{
      noteId: note.noteId,
      content: translated.content,
      item: translated.metadata?.item,
      reason: translated.metadata?.reason,
    }];
  }

  const ai = getAiClient();
  if (!ai) {
    return notes.map((note) => ({
      noteId: note.noteId,
      content: fallbackText(note.content.trim()),
      item: note.item ? fallbackText(note.item.trim()) : undefined,
      reason: note.reason ? fallbackText(note.reason.trim()) : undefined,
    }));
  }

  const payload = notes.map((note) => ({
    content: note.content.trim(),
    ...(note.item?.trim() ? { item: note.item.trim() } : {}),
    ...(note.reason?.trim() ? { reason: note.reason.trim() } : {}),
  }));

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{
        parts: [{
          text: `Translate each kitchen note from ${LANG_NAMES[sourceLang]} into pl, en, ua.
Return ONLY a JSON array with ${notes.length} objects in the same order.
Each object: { "content": {"pl","en","ua"}, optional "item", optional "reason" } with same nested shape.
Keep numbers and units unchanged.

Input:
${JSON.stringify(payload)}`,
        }],
      }],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text?.trim();
    if (!raw) throw new Error('Empty batch translation response');

    const parsed = JSON.parse(raw) as Array<{
      content?: Partial<LocalizedText>;
      item?: Partial<LocalizedText>;
      reason?: Partial<LocalizedText>;
    }>;

    return notes.map((note, index) => {
      const entry = parsed[index] || {};
      return {
        noteId: note.noteId,
        content: normalizeLocalizedText(entry.content, note.content.trim()),
        item: note.item ? normalizeLocalizedText(entry.item, note.item.trim()) : undefined,
        reason: note.reason ? normalizeLocalizedText(entry.reason, note.reason.trim()) : undefined,
      };
    });
  } catch (err) {
    console.error('Batch translation failed, using source text for all languages:', err);
    return notes.map((note) => ({
      noteId: note.noteId,
      content: fallbackText(note.content.trim()),
      item: note.item ? fallbackText(note.item.trim()) : undefined,
      reason: note.reason ? fallbackText(note.reason.trim()) : undefined,
    }));
  }
}
