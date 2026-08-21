
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from './utils/supabase';
import { KitchenNote, AppState, Language, TabConfig, NewKitchenNote } from './types';
import { translations } from './translations';
import { mapFunctionCallToNote } from './utils/voiceTools';
import { migrateNotes, migrateTabConfig, sourceOnlyLocalizedText } from './utils/localization';
import { translateNotesBatch, translateText } from './utils/translate';
import { categorizeTranscript, transcribeAudio } from './utils/voiceProcess';

// UI Components
import Dashboard from './components/Dashboard';
import Header from './components/Header';
import RecordingOverlay from './components/RecordingOverlay';
import Login from './components/Login';
import AdminPanel from './components/AdminPanel';
import HistoryView from './components/HistoryView';
import SettingsPanel from './components/SettingsPanel';

const ADMIN_EMAIL = 'admin@chefvoice.com';
const STORAGE_KEY = 'chefvoice_local_notes';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    notes: [],
    history: [],
    isRecording: false,
    status: 'idle',
    language: 'pl',
    isAuthenticated: false,
    isAdmin: false,
    isAdminView: false,
    isHistoryView: false,
    isSettingsView: false,
    whitelist: [],
    currentUserEmail: null
  });

  const [tabs, setTabs] = useState<TabConfig[]>(() => {
    const saved = localStorage.getItem('chefvoice_tabs_config');
    if (saved) {
      try {
        return JSON.parse(saved).map(migrateTabConfig);
      } catch (e) {
        console.error("Failed to parse saved tabs:", e);
      }
    }
    return [
      { id: 'ALERT', title: 'Do zrobienia', iconName: 'alert', color: 'blue', isVisible: true },
      { id: 'TOMORROW', title: 'Na jutro', iconName: 'tomorrow', color: 'rose', isVisible: true },
      { id: 'WASTE', title: 'Straty', iconName: 'waste', color: 'amber', isVisible: true },
      { id: 'ORDER', title: 'Braki', iconName: 'order', color: 'indigo', isVisible: true }
    ];
  });

  const handleUpdateTabs = async (newTabs: TabConfig[]) => {
    const migrated = newTabs.map(migrateTabConfig);
    setTabs(migrated);
    localStorage.setItem('chefvoice_tabs_config', JSON.stringify(migrated));
  };

  const translateAndSaveTab = async (tab: TabConfig, sourceLang: Language): Promise<TabConfig> => {
    if (!tab.id.startsWith('CUSTOM_') || typeof tab.title === 'object') {
      return tab;
    }

    const title = await translateText(tab.title, sourceLang);
    return { ...tab, title };
  };

  const [volume, setVolume] = useState(0);
  const [frequencyBands, setFrequencyBands] = useState<number[]>(() => new Array(28).fill(0));
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const t = translations[state.language];

  // Auth Listener and Initial Fetch
  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          handleAuthSuccess(session.user.email || '', session.user.id);
        }
      }).catch(err => console.error("Supabase Session Error:", err));

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) {
          handleAuthSuccess(session.user.email || '', session.user.id);
        } else {
          setState(prev => ({ ...prev, isAuthenticated: false, currentUserEmail: null, notes: [], history: [] }));
        }
      });
      return () => subscription.unsubscribe();
    } else {
      // W trybie demo sprawdzamy lokalną sesję kucharza
      const savedUser = localStorage.getItem('chefvoice_demo_user');
      if (savedUser) {
        handleAuthSuccess(savedUser, 'demo-id');
      }
    }
  }, []);

  const handleAuthSuccess = async (email: string, userId: string) => {
    setState(prev => ({ 
      ...prev, 
      isAuthenticated: true, 
      currentUserEmail: email, 
      isAdmin: email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    }));
    fetchNotes();
  };

  const fetchNotes = async () => {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('notes')
          .select('*')
          .order('timestamp', { ascending: false });
        
        if (error) throw error;
        if (data) setState(prev => ({ ...prev, notes: migrateNotes(data), history: migrateNotes(data) }));
      } catch (err) {
        console.error("Fetch failed, falling back to local:", err);
        loadLocalNotes();
      }
    } else {
      loadLocalNotes();
    }
  };

  const loadLocalNotes = () => {
    const local = localStorage.getItem(STORAGE_KEY);
    const data = local ? migrateNotes(JSON.parse(local)) : [];
    setState(prev => ({ ...prev, notes: data, history: data }));
  };

  const createPlaceholderNote = (note: NewKitchenNote, sourceLang: Language): KitchenNote => ({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    type: note.type,
    sourceLang,
    content: sourceOnlyLocalizedText(note.content, sourceLang),
    metadata: note.metadata
      ? {
          ...note.metadata,
          item: note.metadata.item ? sourceOnlyLocalizedText(note.metadata.item, sourceLang) : undefined,
          reason: note.metadata.reason ? sourceOnlyLocalizedText(note.metadata.reason, sourceLang) : undefined,
        }
      : undefined,
  });

  const persistNotesLocally = (notesToAdd: KitchenNote[]) => {
    setState((prev) => {
      const updated = [...notesToAdd, ...prev.notes];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return {
        ...prev,
        notes: updated,
        history: [...notesToAdd, ...prev.history],
      };
    });
  };

  const persistNotesToSupabase = async (notesToAdd: KitchenNote[]) => {
    if (!isSupabaseConfigured) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('notes')
        .insert(notesToAdd.map((note) => ({ ...note, user_id: user.id })))
        .select();

      if (error) throw error;
      if (data?.length) {
        const saved = migrateNotes(data);
        setState((prev) => ({
          ...prev,
          notes: [...saved, ...prev.notes.filter((note) => !saved.some((s) => s.id === note.id))],
          history: [...saved, ...prev.history.filter((note) => !saved.some((s) => s.id === note.id))],
        }));
      }
    } catch (err) {
      console.error('Supabase Save Error:', err);
    }
  };

  const persistNotes = (notesToAdd: KitchenNote[]) => {
    persistNotesLocally(notesToAdd);
    void persistNotesToSupabase(notesToAdd);
  };

  const updateNote = useCallback(async (id: string, patch: Partial<KitchenNote>) => {
    setState((prev) => {
      const applyPatch = (note: KitchenNote) => (note.id === id ? { ...note, ...patch } : note);
      const notes = prev.notes.map(applyPatch);
      const history = prev.history.map(applyPatch);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      return { ...prev, notes, history };
    });

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('notes').update(patch).eq('id', id);
        if (error) throw error;
      } catch (err) {
        console.error('Supabase Update Error:', err);
      }
    }
  }, []);

  const translateNotesInBackground = (
    savedNotes: KitchenNote[],
    inputs: NewKitchenNote[],
    sourceLang: Language,
  ) => {
    void (async () => {
      const results = await translateNotesBatch(
        savedNotes.map((saved, index) => ({
          noteId: saved.id,
          content: inputs[index].content,
          item: inputs[index].metadata?.item,
          reason: inputs[index].metadata?.reason,
        })),
        sourceLang,
      );

      await Promise.all(results.map(async (result) => {
        const index = savedNotes.findIndex((note) => note.id === result.noteId);
        const input = inputs[index];
        if (!input) return;

        await updateNote(result.noteId, {
          content: result.content,
          metadata: input.metadata
            ? {
                ...input.metadata,
                item: result.item ?? (input.metadata.item ? sourceOnlyLocalizedText(input.metadata.item, sourceLang) : undefined),
                reason: result.reason ?? (input.metadata.reason ? sourceOnlyLocalizedText(input.metadata.reason, sourceLang) : undefined),
              }
            : undefined,
        });
      }));
    })();
  };

  const editNote = useCallback((id: string, input: NewKitchenNote, sourceLang: Language) => {
    const patch: Partial<KitchenNote> = {
      sourceLang,
      content: sourceOnlyLocalizedText(input.content, sourceLang),
      metadata: input.metadata
        ? {
            ...input.metadata,
            item: input.metadata.item
              ? sourceOnlyLocalizedText(input.metadata.item, sourceLang)
              : undefined,
            reason: input.metadata.reason
              ? sourceOnlyLocalizedText(input.metadata.reason, sourceLang)
              : undefined,
          }
        : undefined,
    };

    void updateNote(id, patch);
    translateNotesInBackground([{ id } as KitchenNote], [input], sourceLang);
  }, [updateNote]);

  const addNote = useCallback((note: NewKitchenNote, sourceLang: Language) => {
    const saved = createPlaceholderNote(note, sourceLang);
    persistNotes([saved]);
    translateNotesInBackground([saved], [note], sourceLang);
  }, [updateNote]);

  const addNotes = useCallback((notes: NewKitchenNote[], sourceLang: Language) => {
    if (notes.length === 0) return;
    const saved = notes.map((note) => createPlaceholderNote(note, sourceLang));
    persistNotes(saved);
    translateNotesInBackground(saved, notes, sourceLang);
  }, [updateNote]);

  const deleteNote = useCallback(async (id: string) => {
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('notes').delete().eq('id', id);
        if (error) throw error;
      } catch (err) {
        console.error("Supabase Delete Error:", err);
      }
    }

    setState(prev => {
      const updated = prev.notes.filter(n => n.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { ...prev, notes: updated };
    });
  }, []);

  const processVoiceInBackground = (
    transcript: string,
    lang: Language,
    currentTabs: TabConfig[],
  ) => {
    void (async () => {
      setState((prev) => ({ ...prev, status: 'processing' }));
      try {
        const functionCalls = await categorizeTranscript(transcript, lang, currentTabs);
        const newNotes = functionCalls
          .map((fc) => mapFunctionCallToNote(fc.name, fc.args, currentTabs, lang))
          .filter((note): note is NewKitchenNote => !!note?.content?.trim());

        if (newNotes.length > 0) {
          addNotes(newNotes, lang);
        }
      } catch (err) {
        console.error('Voice categorization error:', err);
        setState((prev) => ({ ...prev, status: 'error' }));
        setTimeout(() => setState((p) => ({ ...p, status: 'idle' })), 2000);
        return;
      }

      setState((prev) => ({ ...prev, status: 'idle' }));
    })();
  };

  const processAudio = async (audioBlob: Blob) => {
    const lang = state.language;
    const currentTabs = tabs;

    setState((prev) => ({ ...prev, status: 'processing' }));
    try {
      const transcript = await transcribeAudio(audioBlob, lang);

      setState((prev) => ({ ...prev, status: 'idle', isRecording: false }));

      if (transcript) {
        processVoiceInBackground(transcript, lang, currentTabs);
      }
    } catch (err) {
      console.error('Transcription error:', err);
      setState((prev) => ({ ...prev, status: 'error', isRecording: false }));
      setTimeout(() => setState((p) => ({ ...p, status: 'idle' })), 2000);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.ondataavailable = (e) => e.data.size > 0 && audioChunksRef.current.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType });
        processAudio(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 512;
      analyserRef.current.smoothingTimeConstant = 0.72;
      source.connect(analyserRef.current);

      const bandCount = 28;

      const updateVolume = () => {
        if (!analyserRef.current) return;
        const bufferLength = analyserRef.current.frequencyBinCount;
        const data = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(data);

        const bands: number[] = [];
        const voiceRange = Math.floor(bufferLength * 0.75);

        for (let i = 0; i < bandCount; i++) {
          const start = Math.floor((i / bandCount) * voiceRange);
          const end = Math.max(start + 1, Math.floor(((i + 1) / bandCount) * voiceRange));
          let sum = 0;
          for (let j = start; j < end; j++) sum += data[j];
          bands.push(sum / (end - start) / 255);
        }

        const peak = Math.max(...bands);
        const avg = bands.reduce((a, b) => a + b, 0) / bands.length;
        const amplified = Math.min(1, Math.pow(Math.max(peak, avg * 1.15), 0.8) * 2.2);

        setVolume(amplified);
        setFrequencyBands(bands.map((b) => Math.min(1, Math.pow(b, 0.85) * 2.8)));
        animationFrameRef.current = requestAnimationFrame(updateVolume);
      };

      mediaRecorder.start();
      updateVolume();
      setState(prev => ({ ...prev, isRecording: true, status: 'listening' }));
    } catch (err) {
      console.error("Mic error:", err);
      setState(prev => ({ ...prev, status: 'error' }));
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    audioContextRef.current?.close();
    setVolume(0);
    setFrequencyBands(new Array(28).fill(0));
  };

  const logout = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    localStorage.removeItem('chefvoice_demo_user');
    setState(prev => ({ ...prev, isAuthenticated: false, currentUserEmail: null, notes: [], history: [] }));
  };

  if (!state.isAuthenticated) {
    return (
      <Login 
        lang={state.language} 
        onLangChange={(l) => setState(p => ({...p, language: l}))} 
        whitelist={state.whitelist} 
        onDemoLogin={(email) => handleAuthSuccess(email, 'demo-id')}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-900 overflow-hidden">
      {!isSupabaseConfigured && (
        <div className="bg-amber-600/20 text-amber-400 text-[10px] py-1 text-center font-bold uppercase tracking-widest border-b border-amber-600/30">
          Tryb Demo (Dane zapisywane lokalnie)
        </div>
      )}
      <Header 
        status={state.status} 
        currentLang={state.language} 
        onLangChange={(l) => setState(p => ({...p, language: l}))} 
        onLogout={logout}
        isAdmin={state.isAdmin}
        isAdminView={state.isAdminView}
        isHistoryView={state.isHistoryView}
        isSettingsView={!!state.isSettingsView}
        onToggleAdmin={() => setState(p => ({...p, isAdminView: !p.isAdminView, isHistoryView: false, isSettingsView: false}))}
        onToggleHistory={() => setState(p => ({...p, isHistoryView: !p.isHistoryView, isAdminView: false, isSettingsView: false}))}
        onToggleSettings={() => setState(p => ({...p, isSettingsView: !p.isSettingsView, isHistoryView: false, isAdminView: false}))}
      />
      <main className="flex-1 p-4 md:p-8 overflow-y-auto overscroll-contain">
        {state.isAdminView ? (
          <AdminPanel whitelist={state.whitelist} onAdd={(e) => setState(p => ({...p, whitelist: [...p.whitelist, e]}))} onRemove={(e) => setState(p => ({...p, whitelist: p.whitelist.filter(x => x !== e)}))} lang={state.language} />
        ) : state.isHistoryView ? (
          <HistoryView history={state.history} lang={state.language} />
        ) : state.isSettingsView ? (
          <SettingsPanel
            tabs={tabs}
            onUpdateTabs={handleUpdateTabs}
            onTranslateTab={translateAndSaveTab}
            lang={state.language}
            onBack={() => setState(p => ({...p, isSettingsView: false}))}
          />
        ) : (
          <Dashboard notes={state.notes} onDeleteNote={deleteNote} onAddNote={addNote} onEditNote={editNote} lang={state.language} tabs={tabs} />
        )}
      </main>
      
      {!state.isAdminView && !state.isHistoryView && !state.isSettingsView && (
        <div className={`fixed bottom-0 left-0 right-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 flex justify-center pointer-events-none transition-opacity duration-300 ${state.isRecording ? 'opacity-0' : 'opacity-100'}`}>
          <button 
            onClick={startRecording} 
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center bg-indigo-600 shadow-[0_0_30px_rgba(79,70,229,0.45)] ring-4 ring-slate-900/80 transform hover:scale-105 active:scale-95 pointer-events-auto transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 00-3 3v10a3 3 0 006 0V3a3 3 0 00-3-3z" />
            </svg>
          </button>
        </div>
      )}
      
      {state.isRecording && (
        <RecordingOverlay
          status={state.status}
          lang={state.language}
          volume={volume}
          frequencyBands={frequencyBands}
          onStop={stopRecording}
        />
      )}
    </div>
  );
};

export default App;
