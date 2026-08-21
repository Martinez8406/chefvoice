import React, { useState } from 'react';
import { KitchenNote, NoteType, Language, TabConfig, NewKitchenNote } from '../types';
import { translations, getTabTitle } from '../translations';
import { getLocalizedText } from '../utils/localization';

interface DashboardProps {
  notes: KitchenNote[];
  onDeleteNote: (id: string) => void;
  onAddNote: (note: NewKitchenNote, sourceLang: Language) => Promise<void>;
  onEditNote: (id: string, note: NewKitchenNote, sourceLang: Language) => void;
  lang: Language;
  tabs: TabConfig[];
}

const colorStyles: Record<string, { border: string; bg: string; text: string }> = {
  blue: { border: 'border-blue-500/50 bg-blue-500/10', text: 'text-blue-400', bg: 'bg-blue-500' },
  rose: { border: 'border-rose-500/50 bg-rose-500/10', text: 'text-rose-400', bg: 'bg-rose-500' },
  amber: { border: 'border-amber-500/50 bg-amber-500/10', text: 'text-amber-400', bg: 'bg-amber-400' },
  indigo: { border: 'border-indigo-500/50 bg-indigo-500/10', text: 'text-indigo-400', bg: 'bg-indigo-500' },
  emerald: { border: 'border-emerald-500/50 bg-emerald-500/10', text: 'text-emerald-400', bg: 'bg-emerald-500' },
  purple: { border: 'border-purple-500/50 bg-purple-500/10', text: 'text-purple-400', bg: 'bg-purple-500' },
  cyan: { border: 'border-cyan-500/50 bg-cyan-500/10', text: 'text-cyan-400', bg: 'bg-cyan-500' },
  orange: { border: 'border-orange-500/50 bg-orange-500/10', text: 'text-orange-400', bg: 'bg-orange-500' },
};

const Dashboard: React.FC<DashboardProps> = ({ notes, onDeleteNote, onAddNote, onEditNote, lang, tabs }) => {
  const visibleTabs = tabs.filter(t => t.isVisible);
  
  // Choose responsive columns count based on visible tabs
  const gridColsClass = 
    visibleTabs.length === 1 ? 'grid-cols-1' :
    visibleTabs.length === 2 ? 'grid-cols-1 md:grid-cols-2' :
    visibleTabs.length === 3 ? 'grid-cols-1 md:grid-cols-3' :
    'grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4';

  return (
    <div className={`grid ${gridColsClass} gap-6 pb-[calc(10rem+env(safe-area-inset-bottom,0px))]`}>
      {visibleTabs.map(tab => {
        const tabNotes = notes.filter(n => n.type === tab.id);
        return (
          <NoteColumn 
            key={tab.id}
            type={tab.id}
            title={getTabTitle(tab, lang)} 
            iconName={tab.iconName}
            color={tab.color}
            notes={tabNotes} 
            onDelete={onDeleteNote}
            onAdd={onAddNote}
            onEdit={onEditNote}
            lang={lang}
          />
        );
      })}
    </div>
  );
};

const NoteColumn: React.FC<{
  type: string;
  title: string;
  iconName: string;
  color: string;
  notes: KitchenNote[];
  onDelete: (id: string) => void;
  onAdd: (note: NewKitchenNote, sourceLang: Language) => Promise<void>;
  onEdit: (id: string, note: NewKitchenNote, sourceLang: Language) => void;
  lang: Language;
}> = ({ type, title, iconName, color, notes, onDelete, onAdd, onEdit, lang }) => {
  const t = translations[lang];
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [content, setContent] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');

  const colors = colorStyles[color] || colorStyles.blue;

  const handleSave = async () => {
    if (!content.trim() || isSaving) return;

    const metadata: NewKitchenNote['metadata'] = {};
    if (qty) metadata.quantity = qty;
    if (reason) metadata.reason = reason;
    if (type === NoteType.ORDER || type === NoteType.WASTE || type === 'ORDER' || type === 'WASTE') metadata.item = content;

    setIsSaving(true);
    try {
      await onAdd({
        type,
        content,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined
      }, lang);

      setContent('');
      setQty('');
      setReason('');
      setIsAdding(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col space-y-4">
      <div className={`flex items-center space-x-3 p-3 rounded-xl border-b-2 bg-slate-800 ${colors.border}`}>
        <span className={colors.text}><TabIcon name={iconName} /></span>
        <h2 className="font-bold text-lg text-white truncate flex-1">{title}</h2>
        <div className="flex items-center space-x-2">
            <span className="bg-slate-900 px-2 py-0.5 rounded text-sm font-bold text-slate-400">
              {notes.length}
            </span>
            <button 
              onClick={() => setIsAdding(!isAdding)}
              className={`p-1 rounded-lg transition-all ${isAdding ? 'bg-red-500/20 text-red-400' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
            >
              {isAdding ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
              )}
            </button>
        </div>
      </div>
      
      <div className="flex-1 space-y-3">
        {isAdding && (
          <div className="bg-slate-800 border-2 border-indigo-500/50 p-4 rounded-xl shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
            <input 
              autoFocus
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
              placeholder={t.manualAddPlaceholder}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
            
            {(type === NoteType.WASTE || type === NoteType.ORDER || type === 'WASTE' || type === 'ORDER') && (
               <input 
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
                  placeholder={t.manualQuantityPlaceholder}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
               />
            )}

            {(type === NoteType.WASTE || type === 'WASTE') && (
               <input 
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
                  placeholder={t.manualReasonPlaceholder}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
               />
            )}

            <div className="flex justify-end space-x-2 mt-2">
              <button onClick={() => setIsAdding(false)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition-colors">
                {t.cancelButton}
              </button>
              <button 
                onClick={handleSave}
                disabled={isSaving}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-lg transition-all"
              >
                {isSaving ? '...' : t.saveButton}
              </button>
            </div>
          </div>
        )}

        {notes.length === 0 && !isAdding ? (
          <div className="text-center py-12 text-slate-600 italic">
            {t.emptyNotes}
          </div>
        ) : (
          notes.map(note => (
            <NoteCard
              key={note.id}
              note={note}
              noteType={type}
              onDelete={() => onDelete(note.id)}
              onEdit={onEdit}
              lang={lang}
            />
          ))
        )}
      </div>
    </div>
  );
};

const NoteCard: React.FC<{
  note: KitchenNote;
  noteType: string;
  onDelete: () => void;
  onEdit: (id: string, note: NewKitchenNote, sourceLang: Language) => void;
  lang: Language;
}> = ({ note, noteType, onDelete, onEdit, lang }) => {
  const t = translations[lang];
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');

  const showQty = noteType === NoteType.WASTE || noteType === NoteType.ORDER || noteType === 'WASTE' || noteType === 'ORDER';
  const showReason = noteType === NoteType.WASTE || noteType === 'WASTE';

  const startEditing = () => {
    setContent(getLocalizedText(note.content, lang));
    setQty(note.metadata?.quantity || '');
    setReason(getLocalizedText(note.metadata?.reason, lang));
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!content.trim()) return;

    const metadata: NewKitchenNote['metadata'] = {};
    if (qty) metadata.quantity = qty;
    if (reason) metadata.reason = reason;
    if (showQty) metadata.item = content;

    onEdit(note.id, {
      type: note.type,
      content,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    }, lang);

    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="bg-slate-800 border-2 border-indigo-500/50 p-4 rounded-xl shadow-xl animate-in fade-in duration-200">
        <input
          autoFocus
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
          placeholder={t.manualAddPlaceholder}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !showReason && !showQty && handleSaveEdit()}
        />

        {showQty && (
          <input
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
            placeholder={t.manualQuantityPlaceholder}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        )}

        {showReason && (
          <input
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none mb-2"
            placeholder={t.manualReasonPlaceholder}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}

        <div className="flex justify-end space-x-2 mt-2">
          <button
            onClick={() => setIsEditing(false)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition-colors"
          >
            {t.cancelButton}
          </button>
          <button
            onClick={handleSaveEdit}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-lg transition-all"
          >
            {t.saveButton}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group bg-slate-800 border border-slate-700 p-4 rounded-xl shadow-md transition-all hover:border-slate-500 relative flex items-start gap-3 animate-in fade-in zoom-in-95 duration-200">
      <div className="flex-1 overflow-hidden min-w-0">
        <div className="flex justify-between items-start mb-1">
          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
            {new Date(note.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <button
          type="button"
          onClick={startEditing}
          className="text-left w-full text-slate-200 font-medium text-lg leading-tight break-words hover:text-white transition-colors"
        >
          {getLocalizedText(note.content, lang)}
        </button>
        
        {(note.metadata?.quantity || note.metadata?.reason) && (
            <div className="mt-2 flex flex-wrap gap-2">
                {note.metadata.quantity && (
                  <div className="flex items-center space-x-1.5">
                    <span className="bg-amber-600/30 text-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-tighter border border-amber-500/30">
                      {t.quantityLabel}
                    </span>
                    <span className="text-amber-400 font-bold text-sm">
                      {note.metadata.quantity}
                    </span>
                  </div>
                )}
                {note.metadata.reason && (
                  <div className="flex items-center space-x-1.5">
                    <span className="bg-slate-700/50 text-slate-400 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-tighter border border-slate-600/30">
                      {t.reasonLabel}
                    </span>
                    <span className="text-slate-400 italic text-xs">
                      {getLocalizedText(note.metadata.reason, lang)}
                    </span>
                  </div>
                )}
            </div>
        )}
      </div>
      
      <div className="flex flex-col gap-2 shrink-0 self-center">
        <button
          onClick={startEditing}
          className="bg-slate-900 hover:bg-indigo-600/20 text-slate-500 hover:text-indigo-400 p-2 rounded-full transition-all border border-slate-700 hover:border-indigo-500/50"
          title={t.editButton}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
        </button>
        <button 
          onClick={onDelete}
          className="bg-slate-900 hover:bg-emerald-600/20 text-slate-500 hover:text-emerald-500 p-2 rounded-full transition-all border border-slate-700 hover:border-emerald-500/50 shadow-inner"
          title="Oznacz jako zrobione"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

// Icons
const TabIcon: React.FC<{ name: string }> = ({ name }) => {
  switch (name) {
    case 'alert':
      return <TodoIcon />;
    case 'tomorrow':
      return <TomorrowIcon />;
    case 'waste':
      return <WasteIcon />;
    case 'order':
      return <OrderIcon />;
    case 'production':
      return <ProductionIcon />;
    default:
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.961 0 1.36 1.246.588 1.81l-3.974 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.974-2.888c-.773-.564-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
      );
  }
};

const ProductionIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
    </svg>
);
const TodoIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
  </svg>
);
const WasteIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);
const OrderIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
  </svg>
);
const TomorrowIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

export default Dashboard;
