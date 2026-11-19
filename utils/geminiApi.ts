import { isSupabaseConfigured, supabase } from './supabase';

export class GeminiApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super('Gemini request failed');
    this.name = 'GeminiApiError';
    this.status = status;
  }
}

/**
 * Calls the app's own server endpoint. The Gemini API key stays on the server.
 */
export async function callGemini<T>(body: unknown): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (isSupabaseConfigured) {
    const { data: { session } } = await supabase.auth.getSession();
    let token = session?.access_token;
    const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
    if (token && expiresAtMs && expiresAtMs < Date.now() + 30_000) {
      const refreshed = await supabase.auth.refreshSession();
      token = refreshed.data.session?.access_token;
    }
    if (!token) throw new GeminiApiError(401);
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch('/api/gemini', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new GeminiApiError(0);
  }

  if (!response.ok) {
    throw new GeminiApiError(response.status);
  }

  try {
    return await response.json() as T;
  } catch {
    throw new GeminiApiError(response.status);
  }
}
