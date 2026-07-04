
import React, { useMemo } from 'react';
import { Language } from '../types';
import { translations } from '../translations';

interface Props {
  status: string;
  lang: Language;
  volume?: number;
  frequencyBands?: number[];
  onStop?: () => void;
}

const BAR_COUNT = 28;

const RecordingOverlay: React.FC<Props> = ({
  status,
  lang,
  volume = 0,
  frequencyBands,
  onStop,
}) => {
  const t = translations[lang];
  const isConnecting = status === 'connecting';
  const isProcessing = status === 'processing';
  const isListening = !isConnecting && !isProcessing;

  const fallbackBars = useMemo(
    () => [...Array(BAR_COUNT)].map(() => 0.35 + Math.random() * 0.25),
    [],
  );
  const bars = frequencyBands?.length ? frequencyBands : fallbackBars;
  const boostedVolume = Math.min(1, volume * 1.35);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-2xl transition-all duration-500">
      {/* Dynamic Background Glow */}
      <div
        className={`absolute w-[720px] h-[720px] rounded-full blur-[160px] pointer-events-none transition-all duration-300 ${
          isProcessing
            ? 'bg-emerald-500 opacity-25 animate-pulse'
            : isConnecting
              ? 'bg-amber-500 opacity-20'
              : 'bg-indigo-500'
        }`}
        style={{
          opacity: isProcessing ? undefined : 0.18 + boostedVolume * 0.42,
          transform: `scale(${1 + (isProcessing ? 0.25 : boostedVolume * 0.65)})`,
        }}
      ></div>

      <div className="relative flex items-center justify-center w-[min(92vw,28rem)] h-[min(92vw,28rem)] pointer-events-none">
        {/* Volume-reactive outer ring */}
        {isListening && (
          <div
            className="absolute inset-0 rounded-full border-4 border-indigo-400/30 transition-all duration-100"
            style={{
              transform: `scale(${1 + boostedVolume * 0.18})`,
              boxShadow: `0 0 ${24 + boostedVolume * 80}px rgba(99, 102, 241, ${0.25 + boostedVolume * 0.55})`,
            }}
          ></div>
        )}

        {/* Pulsating Rings */}
        <div
          className={`absolute inset-4 rounded-full border-2 animate-[ping_3s_linear_infinite] ${
            isProcessing ? 'border-emerald-500/30' : 'border-indigo-500/20'
          }`}
        ></div>
        <div
          className={`absolute inset-10 rounded-full border animate-[ping_2.2s_linear_infinite] [animation-delay:0.4s] ${
            isProcessing ? 'border-emerald-500/15' : 'border-violet-400/15'
          }`}
        ></div>

        {/* Dynamic Waveform or Loader */}
        <div className="relative flex items-end justify-center gap-1 sm:gap-1.5 h-56 sm:h-64 w-full max-w-xl px-6 sm:px-10">
          {isProcessing ? (
            <div className="flex items-center space-x-3 h-full">
              <div className="w-5 h-5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              <div className="w-5 h-5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
              <div className="w-5 h-5 bg-emerald-500 rounded-full animate-bounce"></div>
            </div>
          ) : (
            bars.slice(0, BAR_COUNT).map((level, i) => {
              const barLevel = isConnecting ? 0.12 : Math.min(1, level * 1.4 + boostedVolume * 0.15);
              const height = isConnecting ? 14 : Math.max(14, barLevel * 100);
              const glow = !isConnecting && barLevel > 0.15;

              return (
                <div
                  key={i}
                  className={`w-2.5 sm:w-3.5 rounded-full transition-all duration-75 ${
                    isConnecting
                      ? 'bg-amber-400/50'
                      : 'bg-gradient-to-t from-indigo-600 via-indigo-400 to-violet-300'
                  }`}
                  style={{
                    height: `${height}%`,
                    boxShadow: glow
                      ? `0 0 ${8 + barLevel * 28}px rgba(129, 140, 248, ${0.35 + barLevel * 0.55})`
                      : 'none',
                    opacity: isConnecting ? 0.45 : 0.55 + barLevel * 0.45,
                    transform: glow ? `scaleY(${1 + barLevel * 0.08})` : undefined,
                  }}
                ></div>
              );
            })
          )}
        </div>

        {/* Center mic pulse while listening */}
        {isListening && (
          <div
            className="absolute bottom-2 flex items-center justify-center w-16 h-16 rounded-full bg-indigo-500/20 border border-indigo-400/40 transition-all duration-100"
            style={{
              transform: `scale(${1 + boostedVolume * 0.35})`,
              boxShadow: `0 0 ${20 + boostedVolume * 50}px rgba(99, 102, 241, ${0.3 + boostedVolume * 0.5})`,
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-8 w-8 text-indigo-200"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 00-3 3v10a3 3 0 006 0V3a3 3 0 00-3-3z"
              />
            </svg>
          </div>
        )}
      </div>
      
      {/* Status Info */}
      <div className="mt-8 text-center z-10 pointer-events-none px-6">
        <div className={`text-3xl font-black tracking-[0.2em] uppercase transition-colors duration-500 ${
          isProcessing ? 'text-emerald-400' : isConnecting ? 'text-amber-400' : 'text-white'
        }`}>
          {isProcessing ? t.overlayProcessing : isConnecting ? t.overlayConnecting : t.overlayListening}
        </div>
        <div className="mt-2 text-slate-400 text-lg font-medium tracking-wide">
          {isProcessing ? 'Wyśmienicie, przetwarzam Twoje notatki...' : isConnecting ? 'Przygotowuję dyktafon...' : 'Słucham Cię Szefie...'}
        </div>
      </div>

      {/* STOP BUTTON */}
      {!isProcessing && onStop && (
        <div className="mt-20 flex flex-col items-center">
          <button 
            onClick={onStop}
            className="group relative flex flex-col items-center justify-center active:scale-95 transition-all pointer-events-auto"
          >
            <div className="w-28 h-28 bg-gradient-to-br from-red-500 to-rose-700 rounded-full flex items-center justify-center shadow-[0_0_60px_rgba(225,29,72,0.5)] border-4 border-white/20">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-14 w-14 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
              </svg>
            </div>
            <div className="mt-4 bg-red-600 text-white text-[11px] font-black uppercase tracking-[0.3em] px-5 py-2 rounded-full shadow-lg border border-red-400/50">
              ZAKOŃCZ I ZAPISZ
            </div>
          </button>
        </div>
      )}

      {/* Decorative corners */}
      <div className="absolute top-10 left-10 w-20 h-20 border-t-2 border-l-2 border-slate-700 rounded-tl-3xl pointer-events-none opacity-50"></div>
      <div className="absolute top-10 right-10 w-20 h-20 border-t-2 border-r-2 border-slate-700 rounded-tr-3xl pointer-events-none opacity-50"></div>
      <div className="absolute bottom-10 left-10 w-20 h-20 border-b-2 border-l-2 border-slate-700 rounded-bl-3xl pointer-events-none opacity-50"></div>
      <div className="absolute bottom-10 right-10 w-20 h-20 border-b-2 border-r-2 border-slate-700 rounded-br-3xl pointer-events-none opacity-50"></div>

      <style>{`
        @keyframes ping {
          0% { transform: scale(0.8); opacity: 0.6; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default RecordingOverlay;
