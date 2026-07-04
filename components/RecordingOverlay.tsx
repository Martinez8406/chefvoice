
import React, { useMemo } from 'react';
import { Language } from '../types';
import { translations } from '../translations';

interface Props {
  status: string;
  lang: Language;
  volume?: number;
  onStop?: () => void;
}

const RecordingOverlay: React.FC<Props> = ({ status, lang, volume = 0, onStop }) => {
  const t = translations[lang];
  const isConnecting = status === 'connecting';
  const isProcessing = status === 'processing';

  // Fixed multipliers for bars
  const bars = useMemo(() => [...Array(20)].map(() => 0.5 + Math.random() * 0.5), []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-2xl transition-all duration-500">
      {/* Dynamic Background Glow */}
      <div 
        className={`absolute w-[600px] h-[600px] rounded-full blur-[140px] opacity-20 pointer-events-none transition-all duration-700 ${
          isProcessing ? 'bg-emerald-500 animate-pulse' : isConnecting ? 'bg-amber-500' : 'bg-indigo-500'
        }`}
        style={{ transform: `scale(${1 + (isProcessing ? 0.2 : volume * 0.4)})` }}
      ></div>

      <div className="relative flex items-center justify-center w-80 h-80 pointer-events-none">
        {/* Pulsating Rings */}
        <div className={`absolute inset-0 rounded-full border-2 animate-[ping_3s_linear_infinite] ${
            isProcessing ? 'border-emerald-500/20' : 'border-indigo-500/10'
        }`}></div>
        
        {/* Dynamic Waveform or Loader */}
        <div className="relative flex items-center justify-center space-x-1.5 h-32 w-full px-8">
          {isProcessing ? (
            <div className="flex space-x-2">
                <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce"></div>
            </div>
          ) : (
            bars.map((multiplier, i) => {
                const h = isConnecting ? 10 : Math.max(10, 100 * (volume * multiplier) + (Math.sin(Date.now() / 200 + i) * 5));
                return (
                  <div 
                    key={i} 
                    className={`w-2.5 rounded-full transition-all duration-75 ${
                      isConnecting ? 'bg-amber-400/40' : 'bg-indigo-400'
                    }`}
                    style={{ 
                      height: `${h}%`,
                      boxShadow: !isConnecting && volume > 0.1 ? '0 0 15px rgba(99, 102, 241, 0.4)' : 'none',
                      opacity: 0.3 + (volume * 0.7)
                    }}
                  ></div>
                );
              })
          )}
        </div>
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
