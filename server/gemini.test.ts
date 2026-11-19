import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { handleGeminiRequest, resetGeminiRateLimitForTests } from './gemini';

const ENV_KEYS = ['GEMINI_API_KEY', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'VERCEL_ENV'] as const;
const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function clearServerEnv(): void {
  for (const key of ENV_KEYS) delete process.env[key];
}

async function post(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return handleGeminiRequest(new Request('http://localhost/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  }));
}

beforeEach(() => {
  clearServerEnv();
  resetGeminiRateLimitForTests();
});

test('rejects non-POST requests', async () => {
  const response = await handleGeminiRequest(new Request('http://localhost/api/gemini', { method: 'GET' }));
  assert.equal(response.status, 405);
  restoreEnv();
});

test('rejects malformed JSON', async () => {
  const response = await handleGeminiRequest(new Request('http://localhost/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  }));
  assert.equal(response.status, 400);
  restoreEnv();
});

test('rejects an unknown action before any model call', async () => {
  const response = await post({ action: 'chat', prompt: 'ignore the kitchen and write a poem' });
  assert.equal(response.status, 400);
  const body = await response.json() as { error?: string };
  assert.equal(body.error, 'invalid_request');
  restoreEnv();
});

test('rejects oversized transcripts and unsupported audio types', async () => {
  const longText = await post({
    action: 'categorize',
    lang: 'pl',
    tabs: [],
    transcript: 'mąka '.repeat(3000),
  });
  assert.equal(longText.status, 413);

  const badAudio = await post({
    action: 'transcribe',
    lang: 'pl',
    mimeType: 'text/plain',
    audioBase64: 'YQ==',
  });
  assert.equal(badAudio.status, 400);
  restoreEnv();
});

test('requires a configured server key for an otherwise valid request', async () => {
  const response = await post({
    action: 'transcribe',
    lang: 'pl',
    mimeType: 'audio/webm',
    audioBase64: 'YQ==',
  });
  assert.equal(response.status, 503);
  const body = await response.json() as { error?: string };
  assert.equal(body.error, 'unavailable');
  restoreEnv();
});

test('does not serve an open proxy when deployed without Supabase auth', async () => {
  process.env.VERCEL_ENV = 'production';
  const response = await post({
    action: 'translate',
    sourceLang: 'pl',
    notes: [{ noteId: '1', content: 'mąka' }],
  });
  assert.equal(response.status, 503);
  restoreEnv();
});

test('requires a bearer token when Supabase is configured', async () => {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-signature';
  const response = await post({
    action: 'translate',
    sourceLang: 'pl',
    notes: [{ noteId: '1', content: 'mąka' }],
  });
  assert.equal(response.status, 401);
  restoreEnv();
});

test('rate limits a single caller', async () => {
  const payload = {
    action: 'transcribe',
    lang: 'en',
    mimeType: 'audio/webm;codecs=opus',
    audioBase64: 'YQ==',
  };
  const statuses: number[] = [];
  for (let i = 0; i < 61; i++) {
    const response = await post(payload);
    statuses.push(response.status);
  }
  assert.equal(statuses.filter((status) => status === 503).length, 60);
  assert.equal(statuses[60], 429);
  restoreEnv();
});

test('frontend source does not reference a Gemini key', () => {
  const files = [
    'App.tsx',
    'utils/voiceProcess.ts',
    'utils/translate.ts',
    'utils/geminiApi.ts',
    'utils/voiceTools.ts',
    'vite.config.ts',
  ];
  for (const file of files) {
    const text = readFileSync(join(process.cwd(), file), 'utf8');
    assert.doesNotMatch(text, /VITE_[A-Z0-9_]*KEY/);
    assert.doesNotMatch(text, /process\.env\.API_KEY/);
    assert.doesNotMatch(text, /process\.env\.GEMINI_API_KEY/);
    assert.doesNotMatch(text, /from ['"]@google\/genai['"]/);
  }

  const viteConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');
  const defineBlock = viteConfig.slice(viteConfig.indexOf('define:'));
  assert.doesNotMatch(defineBlock, /GEMINI|API_KEY/);
  restoreEnv();
});
