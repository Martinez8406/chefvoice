import { Language, TabConfig } from '../types';
import { callGemini } from './geminiApi';

const MAX_AUDIO_BASE64_CHARS = 3_500_000;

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
  const audioBase64 = await blobToBase64(blob);
  if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
    throw new Error('Recording is too long');
  }

  const result = await callGemini<{ text?: string }>({
    action: 'transcribe',
    audioBase64,
    mimeType: blob.type || 'audio/webm',
    lang,
  });

  return result.text?.trim() || '';
}

export async function categorizeTranscript(
  transcript: string,
  lang: Language,
  tabs: TabConfig[],
): Promise<Array<{ name: string; args: Record<string, string | undefined> }>> {
  if (!transcript.trim()) return [];

  const result = await callGemini<{
    functionCalls?: Array<{ name?: string; args?: Record<string, string | undefined> }>;
  }>({
    action: 'categorize',
    transcript,
    lang,
    tabs,
  });

  return (result.functionCalls || [])
    .filter((fc): fc is { name: string; args?: Record<string, string | undefined> } => !!fc.name)
    .map((fc) => ({
      name: fc.name,
      args: fc.args || {},
    }));
}
