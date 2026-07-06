
import React, { useState } from 'react';
import { KitchenNote, NoteType, Language } from '../types';
import { translations } from '../translations';
import { getLocalizedText, localizedTextMatches } from '../utils/localization';

interface HistoryViewProps {
  history: KitchenNote[];
  lang: Language;
}

const HistoryView: React.FC<HistoryViewProps> = ({ history, lang }) => {
  const t = translations[lang];
  const [filter, setFilter] = useState<NoteType | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const filteredHistory = history
    .filter(n => filter === 'ALL' || n.type === filter)
    .filter(n => localizedTextMatches(n.content, search) ||
                 (n.metadata?.item && localizedTextMatches(n.metadata.item, search)))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const getIcon = (type: NoteType) => {
    switch (type) {
      case NoteType.PRODUCTION: return <ProductionIcon className="h-5 w-5 text-emerald-400" />;
      case NoteType.ALERT: return <TodoIcon className="h-5 w-5 text-blue-400" />;
      case NoteType.WASTE: return <WasteIcon className="h-5 w-5 text-amber-400" />;
      case NoteType.ORDER: return <OrderIcon className="h-5 w-5 text-indigo-400" />;
      case NoteType.TOMORROW: return <TomorrowIcon className="h-5 w-5 text-rose-400" />;
    }
  };

  const getCategoryName = (type: NoteType) => {
    switch (type) {
      case NoteType.PRODUCTION: return t.columnProduction;
      case NoteType.ALERT: return t.columnHandover;
      case NoteType.WASTE: return t.columnWaste;
      case NoteType.ORDER: return t.columnOrder;
      case NoteType.TOMORROW: return t.columnTomorrow;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-3xl font-extrabold text-white flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mr-3 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t.historyTitle}
        </h2>
        
        <div className="flex flex-wrap bg-slate-800 p-1 rounded-xl border border-slate-700 gap-1">
            {['ALL', NoteType.ALERT, NoteType.TOMORROW, NoteType.WASTE, NoteType.ORDER].map((f) => (
                <button
                    key={f}
                    onClick={() => setFilter(f as any)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all ${
                        filter === f ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                    }`}
                >
                    {f === 'ALL' ? t.historyAll : getCategoryName(f as NoteType)}
                </button>
            ))}
        </div>
      </div>

      <div className="relative">
        <input 
            type="text" 
            placeholder={t.historySearchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-12 py-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-xl"
        />
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      <div className="space-y-4">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-20 text-slate-600 bg-slate-800/50 rounded-3xl border-2 border-dashed border-slate-700">
            <p className="text-lg italic">{t.emptyHistory}</p>
          </div>
        ) : (
          filteredHistory.map(note => (
            <div key={note.id} className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-lg flex items-center gap-6 hover:border-slate-500 transition-all group">
              <div className="hidden sm:flex flex-col items-center justify-center min-w-[100px] border-r border-slate-700 pr-6">
                <span className="text-sm font-bold text-slate-200">
                    {new Date(note.timestamp).toLocaleDateString([], { day: '2-digit', month: '2-digit' })}
                </span>
                <span className="text-xs text-slate-500">
                    {new Date(note.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              
              <div className="bg-slate-900 p-3 rounded-xl">
                {getIcon(note.type)}
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        {getCategoryName(note.type)}
                    </span>
                    <span className="sm:hidden text-[10px] text-slate-600">
                         • {new Date(note.timestamp).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </span>
                </div>
                <p className="text-white font-medium text-lg capitalize leading-tight">{getLocalizedText(note.content, lang)}</p>
                {note.metadata?.quantity && (
                    <div className="mt-2 text-amber-400 text-sm font-bold">
                        {t.quantityLabel} {note.metadata.quantity}
                    </div>
                )}
                {note.metadata?.reason && (
                    <div className="mt-1 text-slate-500 text-xs italic">
                        {t.reasonLabel} {getLocalizedText(note.metadata.reason, lang)}
                    </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const ProductionIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
    </svg>
);
const TodoIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
  </svg>
);
const WasteIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);
const OrderIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
    </svg>
);
const TomorrowIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

export default HistoryView;
