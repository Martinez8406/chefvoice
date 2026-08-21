
import React, { useState } from 'react';
import { supabase, isSupabaseConfigured, getSupabaseDiagnostics } from '../utils/supabase';
import { Language } from '../types';
import { translations } from '../translations';
import Logo from './Logo';

interface LoginProps {
  lang: Language;
  onLangChange: (lang: Language) => void;
  whitelist: string[];
  onDemoLogin: (email: string) => void;
}

const Login: React.FC<LoginProps> = ({ lang, onLangChange, onDemoLogin }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  
  const t = translations[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    // Fallback dla trybu Demo
    if (!isSupabaseConfigured) {
      console.log("Supabase not configured. Using Demo Mode Login.");
      setTimeout(() => {
        localStorage.setItem('chefvoice_demo_user', email);
        onDemoLogin(email);
        setLoading(false);
      }, 800);
      return;
    }

    try {
      if (isRegistering) {
        const { error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;
        setSuccess(true);
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
    } catch (err: any) {
      setError(err.message || t.loginError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 relative overflow-hidden transition-colors duration-500">
      <div className={`absolute top-[-10%] left-[-10%] w-[40%] h-[40%] blur-[120px] rounded-full opacity-20 ${isRegistering ? 'bg-lime-500' : 'bg-lime-400'}`}></div>

      <div className="max-w-md w-full z-10">
        <div className="text-center mb-8">
          <Logo className="mb-4" imgClassName="h-36 sm:h-44 w-auto drop-shadow-[0_0_28px_rgba(163,230,53,0.25)]" />
          <p className="text-slate-400">{isRegistering ? t.registerSubtitle : t.loginSubtitle}</p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-6 p-4 bg-amber-900/20 border border-amber-600/30 rounded-2xl text-amber-200 text-xs text-center">
            <strong>Tryb testowy aktywny:</strong> Możesz wpisać dowolny email (np. <code>admin@chefvoice.com</code>), aby wejść do aplikacji.
          </div>
        )}

        {isSupabaseConfigured && (() => {
          const diag = getSupabaseDiagnostics();
          if (diag.isPointingToSelf) {
            return (
              <div className="mb-6 p-4 bg-red-950/60 border border-red-500/40 rounded-2xl text-red-200 text-xs">
                <strong className="text-red-400 block mb-1">⚠️ Błąd konfiguracji bazy danych!</strong>
                Wpisałeś adres URL tej aplikacji (<code>{diag.url}</code>) jako <code>SUPABASE_URL</code>.<br /><br />
                Powinieneś tam wpisać adres URL z panelu swojego projektu Supabase. Znajdziesz go w <strong>Project Settings -&gt; API</strong> na stronie Supabase (powinien wyglądać jak <code>https://xyz.supabase.co</code>).<br /><br />
                Popraw go w <strong>Ustawieniach (Settings)</strong> w prawym górnym rogu platformy AI Studio.
              </div>
            );
          }
          if (diag.isInvalidDomain) {
            return (
              <div className="mb-6 p-4 bg-amber-950/60 border border-amber-500/40 rounded-2xl text-amber-200 text-xs">
                <strong className="text-amber-400 block mb-1">⚠️ Nieprawidłowy adres bazy!</strong>
                Wprowadzony adres URL (<code>{diag.url}</code>) nie wygląda na adres projektu Supabase (powinien kończyć się na <code>.supabase.co</code>).
                Sprawdź, czy na pewno skopiowałeś poprawny <strong>Project URL</strong> z panelu Supabase.
              </div>
            );
          }
          if (!diag.keyLooksValid) {
            return (
              <div className="mb-6 p-4 bg-amber-950/60 border border-amber-500/40 rounded-2xl text-amber-200 text-xs">
                <strong className="text-amber-400 block mb-1">⚠️ Niepoprawny klucz anonimowy!</strong>
                Wartość <code>SUPABASE_ANON_KEY</code> powinna być długim kluczem JWT zaczynającym się od <code>eyJ...</code>.
                Sprawdź, czy na pewno skopiowałeś <code>anon public</code> key z panelu API w Supabase.
              </div>
            );
          }
          return null;
        })()}

        <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-2xl">
          <h2 className="text-2xl font-bold text-white mb-6 text-center">
             {isRegistering ? t.registerTitle : t.loginTitle}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-2">{t.emailLabel}</label>
              <input 
                type="email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="chef@kitchen.com"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-2">{t.passwordLabel}</label>
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>

            {error && <p className="text-red-400 text-sm font-medium text-center">{error}</p>}
            {success && <p className="text-emerald-400 text-sm font-medium text-center">{t.registerSuccess}</p>}

            <button 
              type="submit"
              disabled={loading}
              className={`w-full text-white font-bold py-3.5 rounded-xl shadow-lg transform transition-all active:scale-[0.98] ${
                isRegistering ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
            >
              {loading ? '...' : isRegistering ? t.registerButton : t.loginButton}
            </button>
          </form>

          {isSupabaseConfigured && (
            <div className="mt-6 text-center">
              <button onClick={() => setIsRegistering(!isRegistering)} className="text-slate-400 hover:text-white text-sm">
                {isRegistering ? t.switchToLogin : t.switchToRegister}
              </button>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-800 flex justify-center space-x-3">
            {(['pl', 'en', 'ua'] as Language[]).map(l => (
              <button
                key={l}
                onClick={() => onLangChange(l)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${lang === l ? 'bg-slate-800 text-white border border-slate-700' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
