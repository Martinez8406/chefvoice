import { GoogleGenAI } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Language, LocalizedText, TabConfig } from '../types';
import { normalizeLocalizedText } from '../utils/localization';
import { buildSystemInstruction } from '../utils/voiceTools';
import { buildVoiceFunctions } from './voiceSchema';

const MODEL = 'gemini-3.5-flash';

const MAX_BODY_CHARS = 4_200_000;
const MAX_AUDIO_BASE64_CHARS = 3_500_000;
const MAX_TRANSCRIPT_CHARS = 8_000;
const MAX_TABS = 40;
const MAX_TAB_TEXT = 80;
const MAX_NOTES = 30;
const MAX_FIELD_CHARS = 2_000;
const MAX_FUNCTION_CALLS = 20;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 60;

const LANGUAGES: Language[] = ['pl', 'en', 'ua'];
const ICONS = new Set(['alert', 'tomorrow', 'waste', 'order', 'production', 'custom']);
const COLORS = new Set(['blue', 'rose', 'amber', 'indigo', 'emerald', 'purple', 'cyan', 'orange']);
const AUDIO_MIME = /^audio\/(webm|mp4|mpeg|mp3|wav|wave|ogg|aac|x-m4a)\b/i;

const LANG_NAMES: Record<Language, string> = {
  pl: 'Polish',
  en: 'English',
  ua: 'Ukrainian',
};

const TRANSCRIBE_PROMPT: Record<Language, string> = {
  pl: 'Przepisz dokładnie słowa kucharza. Zwróć TYLKO czysty tekst, bez komentarzy i formatowania.',
  en: 'Transcribe exactly what the chef said. Return ONLY plain text, no comments or formatting.',
  ua: 'Точно перепишіть слова кухаря. Поверніть ЛИШЕ чистий текст, без коментарів.',
};

type NoteIn = {
  noteId: string;
  content: string;
  item?: string;
  reason?: string;
};

type TranslationOut = {
  noteId: string;
  content: LocalizedText;
  item?: LocalizedText;
  reason?: LocalizedText;
};

const hitsByUser = new Map<string, number[]>();
let supabaseCache: { url: string; key: string; client: SupabaseClient } | null = null;
let aiCache: { key: string; client: GoogleGenAI } | null = null;

export function resetGeminiRateLimitForTests(): void {
  hitsByUser.clear();
}

function readServerEnv(name: string): string {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function isSupabaseConfigured(): boolean {
  const url = readServerEnv('SUPABASE_URL');
  const key = readServerEnv('SUPABASE_ANON_KEY');
  return url.startsWith('http') && key.length > 20 && !url.includes('placeholder');
}

function demoModeAllowed(): boolean {
  const env = process.env.VERCEL_ENV;
  return !env || env === 'development';
}

function getSupabase(): SupabaseClient | null {
  const url = readServerEnv('SUPABASE_URL');
  const key = readServerEnv('SUPABASE_ANON_KEY');
  if (!url.startsWith('http') || !key) return null;
  if (supabaseCache && supabaseCache.url === url && supabaseCache.key === key) {
    return supabaseCache.client;
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  supabaseCache = { url, key, client };
  return client;
}

function getAi(): GoogleGenAI | null {
  const apiKey = readServerEnv('GEMINI_API_KEY');
  if (!apiKey) return null;
  if (aiCache && aiCache.key === apiKey) return aiCache.client;
  const client = new GoogleGenAI({ apiKey });
  aiCache = { key: apiKey, client };
  return client;
}

function allowRequest(userId: string): boolean {
  const now = Date.now();
  const recent = (hitsByUser.get(userId) || []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hitsByUser.set(userId, recent);
    return false;
  }
  recent.push(now);
  hitsByUser.set(userId, recent);
  if (hitsByUser.size > 5000) {
    const oldest = hitsByUser.keys().next().value;
    if (oldest) hitsByUser.delete(oldest);
  }
  return true;
}

async function authorize(request: Request): Promise<{ userId: string } | Response> {
  if (!isSupabaseConfigured()) {
    if (!demoModeAllowed()) return json({ error: 'unavailable' }, 503);
    return { userId: 'local-demo' };
  }

  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  if (!token || token.length > 8192) return json({ error: 'unauthorized' }, 401);

  const supabase = getSupabase();
  if (!supabase) return json({ error: 'unavailable' }, 503);

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return json({ error: 'unauthorized' }, 401);
    return { userId: data.user.id };
  } catch {
    console.error('gemini auth check failed');
    return json({ error: 'unauthorized' }, 401);
  }
}

function parseLang(value: unknown): Language | null {
  return typeof value === 'string' && (LANGUAGES as string[]).includes(value) ? value as Language : null;
}

function parseTabs(value: unknown): TabConfig[] | null {
  if (!Array.isArray(value) || value.length > MAX_TABS) return null;
  const tabs: TabConfig[] = [];

  for (const item of value) {
    if (!item || typeof item !== 'object') return null;
    const tab = item as Record<string, unknown>;
    if (typeof tab.id !== 'string' || tab.id.length === 0 || tab.id.length > MAX_TAB_TEXT) return null;

    let title: TabConfig['title'];
    if (typeof tab.title === 'string') {
      if (tab.title.length > MAX_TAB_TEXT) return null;
      title = tab.title;
    } else if (tab.title && typeof tab.title === 'object') {
      const localized = tab.title as Record<string, unknown>;
      const pick = (key: Language) => (typeof localized[key] === 'string' ? localized[key].slice(0, MAX_TAB_TEXT) : '');
      title = { pl: pick('pl'), en: pick('en'), ua: pick('ua') };
    } else {
      return null;
    }

    const iconName = typeof tab.iconName === 'string' && ICONS.has(tab.iconName)
      ? tab.iconName as TabConfig['iconName']
      : 'custom';
    const color = typeof tab.color === 'string' && COLORS.has(tab.color)
      ? tab.color as TabConfig['color']
      : 'purple';

    tabs.push({
      id: tab.id,
      title,
      iconName,
      color,
      isVisible: tab.isVisible !== false,
    });
  }

  return tabs;
}

function parseAudio(audioBase64: unknown, mimeType: unknown): { audioBase64: string; mimeType: string } | null {
  if (typeof audioBase64 !== 'string') return null;
  const compact = audioBase64.replace(/\s/g, '');
  if (!compact || compact.length > MAX_AUDIO_BASE64_CHARS) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(compact)) return null;
  if (typeof mimeType !== 'string' || mimeType.length > 100 || !AUDIO_MIME.test(mimeType)) return null;
  const mime = mimeType.split(';')[0].trim().toLowerCase();
  return { audioBase64: compact, mimeType: mime === 'audio/mp3' ? 'audio/mpeg' : mime };
}

function parseNotes(value: unknown): NoteIn[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_NOTES) return null;
  const notes: NoteIn[] = [];

  for (const item of value) {
    if (!item || typeof item !== 'object') return null;
    const note = item as Record<string, unknown>;
    if (typeof note.noteId !== 'string' || note.noteId.length === 0 || note.noteId.length > 80) return null;
    if (typeof note.content !== 'string' || note.content.length > MAX_FIELD_CHARS) return null;

    const parsed: NoteIn = { noteId: note.noteId, content: note.content.trim() };
    if (note.item !== undefined && note.item !== null && note.item !== '') {
      if (typeof note.item !== 'string' || note.item.length > MAX_FIELD_CHARS) return null;
      if (note.item.trim()) parsed.item = note.item.trim();
    }
    if (note.reason !== undefined && note.reason !== null && note.reason !== '') {
      if (typeof note.reason !== 'string' || note.reason.length > MAX_FIELD_CHARS) return null;
      if (note.reason.trim()) parsed.reason = note.reason.trim();
    }
    notes.push(parsed);
  }

  return notes;
}

function sanitizeArgs(args: Record<string, unknown> | undefined): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (!args) return out;
  for (const [key, value] of Object.entries(args)) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(key)) continue;
    if (typeof value === 'string') out[key] = value.slice(0, MAX_FIELD_CHARS);
    else if (typeof value === 'number' || typeof value === 'boolean') out[key] = String(value).slice(0, MAX_FIELD_CHARS);
  }
  return out;
}

function parseModelJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(trimmed);
}

async function requestFieldTranslations(
  ai: GoogleGenAI,
  fields: Record<string, string>,
  sourceLang: Language,
): Promise<Record<string, LocalizedText>> {
  const entries = Object.entries(fields).filter(([, value]) => value.trim());
  if (entries.length === 0) return {};

  const payload = Object.fromEntries(entries);
  const fieldList = entries.map(([key]) => key).join(', ');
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
    config: { responseMimeType: 'application/json' },
  });

  const raw = response.text?.trim();
  if (!raw) throw new Error('empty translation');
  const parsed = parseModelJson(raw) as Record<string, Partial<LocalizedText>>;
  const result: Record<string, LocalizedText> = {};
  for (const [key, sourceValue] of entries) {
    result[key] = normalizeLocalizedText(parsed[key], sourceValue);
  }
  return result;
}

async function translateOne(
  ai: GoogleGenAI,
  note: NoteIn,
  sourceLang: Language,
): Promise<TranslationOut> {
  const fields: Record<string, string> = {};
  if (note.content) fields.content = note.content;
  if (note.item) fields.item = note.item;
  if (note.reason) fields.reason = note.reason;

  if (Object.keys(fields).length === 0) {
    return {
      noteId: note.noteId,
      content: normalizeLocalizedText(undefined, ''),
    };
  }

  const translated = await requestFieldTranslations(ai, fields, sourceLang);
  return {
    noteId: note.noteId,
    content: translated.content || normalizeLocalizedText(undefined, note.content),
    item: note.item ? translated.item : undefined,
    reason: note.reason ? translated.reason : undefined,
  };
}

async function translateBatch(
  ai: GoogleGenAI,
  notes: NoteIn[],
  sourceLang: Language,
): Promise<TranslationOut[]> {
  const payload = notes.map((note) => ({
    content: note.content,
    ...(note.item ? { item: note.item } : {}),
    ...(note.reason ? { reason: note.reason } : {}),
  }));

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
    config: { responseMimeType: 'application/json' },
  });

  const raw = response.text?.trim();
  if (!raw) throw new Error('empty batch translation');
  const parsed = parseModelJson(raw) as Array<{
    content?: Partial<LocalizedText>;
    item?: Partial<LocalizedText>;
    reason?: Partial<LocalizedText>;
  }>;

  return notes.map((note, index) => {
    const entry = parsed[index] || {};
    return {
      noteId: note.noteId,
      content: normalizeLocalizedText(entry.content, note.content),
      item: note.item ? normalizeLocalizedText(entry.item, note.item) : undefined,
      reason: note.reason ? normalizeLocalizedText(entry.reason, note.reason) : undefined,
    };
  });
}

async function runAction(ai: GoogleGenAI, body: Record<string, unknown>): Promise<Response> {
  const action = body.action;

  if (action === 'transcribe') {
    const lang = parseLang(body.lang);
    const audio = parseAudio(body.audioBase64, body.mimeType);
    if (!lang || !audio) return json({ error: 'invalid_request' }, 400);

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{
        parts: [
          { inlineData: { mimeType: audio.mimeType, data: audio.audioBase64 } },
          { text: TRANSCRIBE_PROMPT[lang] },
        ],
      }],
    });

    return json({ text: (response.text || '').trim().slice(0, MAX_TRANSCRIPT_CHARS) });
  }

  if (action === 'categorize') {
    const lang = parseLang(body.lang);
    const tabs = parseTabs(body.tabs);
    if (!lang || !tabs || typeof body.transcript !== 'string') return json({ error: 'invalid_request' }, 400);
    if (body.transcript.length > MAX_TRANSCRIPT_CHARS) return json({ error: 'too_large' }, 413);
    const transcript = body.transcript.trim();
    if (!transcript) return json({ functionCalls: [] });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ parts: [{ text: transcript }] }],
      config: {
        systemInstruction: buildSystemInstruction(lang, tabs),
        tools: [{ functionDeclarations: buildVoiceFunctions(tabs, lang) }],
      },
    });

    const functionCalls = (response.functionCalls || [])
      .filter((call) => typeof call.name === 'string' && call.name.length > 0)
      .slice(0, MAX_FUNCTION_CALLS)
      .map((call) => ({
        name: call.name as string,
        args: sanitizeArgs(call.args),
      }));

    return json({ functionCalls });
  }

  if (action === 'translate') {
    const sourceLang = parseLang(body.sourceLang);
    const notes = parseNotes(body.notes);
    if (!sourceLang || !notes) return json({ error: 'invalid_request' }, 400);

    const translations = notes.length === 1
      ? [await translateOne(ai, notes[0], sourceLang)]
      : await translateBatch(ai, notes, sourceLang);

    return json({ translations });
  }

  return json({ error: 'invalid_request' }, 400);
}

export async function handleGeminiRequest(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let raw = '';
  try {
    raw = await request.text();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  if (raw.length > MAX_BODY_CHARS) return json({ error: 'too_large' }, 413);

  let body: unknown;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'invalid_request' }, 400);
  }

  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const record = body as Record<string, unknown>;
  const langOk = record.action === 'translate' ? parseLang(record.sourceLang) : parseLang(record.lang);
  if (record.action === 'transcribe' && !parseAudio(record.audioBase64, record.mimeType)) {
    return json({ error: 'invalid_request' }, 400);
  }
  if (record.action === 'categorize') {
    if (typeof record.transcript !== 'string' || !parseTabs(record.tabs)) return json({ error: 'invalid_request' }, 400);
    if (record.transcript.length > MAX_TRANSCRIPT_CHARS) return json({ error: 'too_large' }, 413);
  }
  if (record.action === 'translate' && !parseNotes(record.notes)) return json({ error: 'invalid_request' }, 400);
  if (!langOk && (record.action === 'transcribe' || record.action === 'categorize' || record.action === 'translate')) {
    return json({ error: 'invalid_request' }, 400);
  }
  if (record.action !== 'transcribe' && record.action !== 'categorize' && record.action !== 'translate') {
    return json({ error: 'invalid_request' }, 400);
  }

  if (!allowRequest(auth.userId)) return json({ error: 'rate_limited' }, 429);

  const ai = getAi();
  if (!ai) return json({ error: 'unavailable' }, 503);

  try {
    return await runAction(ai, record);
  } catch {
    console.error('gemini model call failed');
    return json({ error: 'upstream_failed' }, 502);
  }
}
