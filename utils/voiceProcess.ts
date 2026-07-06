import { GoogleGenAI } from '@google/genai';
import { Language, TabConfig } from '../types';
import { buildVoiceFunctions, buildSystemInstruction } from './voiceTools';

const MODEL = 'gemini-3.5-flash';

const TRANSCRIBE_PROMPT: Record<Language, string> = {
  pl: 'Przepisz dokładnie słowa kucharza. Zwróć TYLKO czysty tekst, bez komentarzy i formatowania.',
  en: 'Transcribe exactly what the chef said. Return ONLY plain text, no comments or formatting.',
  ua: 'Точно перепишіть слова кухаря. Поверніть ЛИШЕ чистий текст, без коментарів.',
};

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: process.env.API_KEY || process.env.GEMINI_API_KEY || '' });
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function transcribeAudio(blob: Blob, lang: Language): Promise<string> {
  const ai = getAiClient();
  const base64Audio = await blobToBase64(blob);

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{
      parts: [
        { inlineData: { mimeType: blob.type || 'audio/webm', data: base64Audio } },
        { text: TRANSCRIBE_PROMPT[lang] },
      ],
    }],
  });

  return response.text?.trim() || '';
}

export async function categorizeTranscript(
  transcript: string,
  lang: Language,
  tabs: TabConfig[],
): Promise<Array<{ name: string; args: Record<string, string | undefined> }>> {
  if (!transcript.trim()) return [];

  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{
      parts: [{ text: transcript }],
    }],
    config: {
      systemInstruction: buildSystemInstruction(lang, tabs),
      tools: [{ functionDeclarations: buildVoiceFunctions(tabs, lang) }],
    },
  });

  return (response.functionCalls || []).map((fc) => ({
    name: fc.name,
    args: fc.args as Record<string, string | undefined>,
  }));
}
