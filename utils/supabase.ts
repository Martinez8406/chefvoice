
import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl = (process.env.SUPABASE_URL || '').trim();
const rawSupabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

// Clean URL: extract only protocol + host if valid URL, to avoid trailing slashes or subpaths (e.g. /rest/v1)
const isValidHttpUrl = (url: string): boolean => {
  if (!url || !url.startsWith('http')) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

let cleanedUrl = '';
if (isValidHttpUrl(rawSupabaseUrl)) {
  try {
    cleanedUrl = new URL(rawSupabaseUrl).origin;
  } catch {
    cleanedUrl = '';
  }
}

// Flaga sprawdzająca, czy mamy realne dane do Supabase
export const isSupabaseConfigured = !!(
  cleanedUrl &&
  rawSupabaseAnonKey &&
  !cleanedUrl.includes('placeholder') &&
  isValidHttpUrl(cleanedUrl)
);

// Inicjalizacja klienta (używamy placeholderów tylko by uniknąć błędów inicjalizacji biblioteki)
const url = isSupabaseConfigured ? cleanedUrl : 'https://placeholder.supabase.co';
const key = isSupabaseConfigured ? rawSupabaseAnonKey : 'placeholder';

export const supabase = createClient(url, key);

export interface SupabaseConfigDiagnostics {
  isConfigured: boolean;
  url: string;
  hasUrl: boolean;
  hasKey: boolean;
  isPointingToSelf: boolean;
  isInvalidDomain: boolean;
  keyLooksValid: boolean;
}

export const getSupabaseDiagnostics = (): SupabaseConfigDiagnostics => {
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  let isPointingToSelf = false;
  if (cleanedUrl && currentOrigin) {
    try {
      const appHost = new URL(currentOrigin).hostname.toLowerCase();
      const supHost = new URL(cleanedUrl).hostname.toLowerCase();
      isPointingToSelf = supHost === appHost || supHost.includes('run.app') || supHost.includes('aistudio');
    } catch (e) {
      isPointingToSelf = cleanedUrl.includes('run.app') || cleanedUrl.includes('aistudio');
    }
  }
  
  const isInvalidDomain = !!(cleanedUrl && !cleanedUrl.includes('supabase.co') && !cleanedUrl.includes('supabase.in') && !cleanedUrl.includes('localhost') && !cleanedUrl.includes('127.0.0.1'));
  const keyLooksValid = !!(rawSupabaseAnonKey && rawSupabaseAnonKey.startsWith('eyJ'));

  return {
    isConfigured: isSupabaseConfigured,
    url: cleanedUrl,
    hasUrl: !!rawSupabaseUrl,
    hasKey: !!rawSupabaseAnonKey,
    isPointingToSelf,
    isInvalidDomain,
    keyLooksValid
  };
};

if (!isSupabaseConfigured) {
  console.warn("Aplikacja działa w trybie DEMO (Brak Supabase). Dane będą zapisywane lokalnie.");
}
