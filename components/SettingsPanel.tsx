import React, { useState } from 'react';
import { TabConfig, Language } from '../types';
import { translations, getTabTitle } from '../translations';
import { getLocalizedText, isCustomTabId } from '../utils/localization';

interface SettingsPanelProps {
  tabs: TabConfig[];
  onUpdateTabs: (newTabs: TabConfig[]) => void;
  onTranslateTab: (tab: TabConfig, sourceLang: Language) => Promise<TabConfig>;
  lang: Language;
  onBack: () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ tabs, onUpdateTabs, onTranslateTab, lang, onBack }) => {
  const t = translations[lang];

  const [newTitle, setNewTitle] = useState('');
  const [newColor, setNewColor] = useState<TabConfig['color']>('blue');
  const [newIcon, setNewIcon] = useState<TabConfig['iconName']>('custom');
  const [isSavingTab, setIsSavingTab] = useState(false);
  const [translatingTabId, setTranslatingTabId] = useState<string | null>(null);
  const [editingTitles, setEditingTitles] = useState<Record<string, string>>({});

  // Form colors & icons options
  const colorOptions: TabConfig['color'][] = ['blue', 'rose', 'amber', 'indigo', 'emerald', 'purple', 'cyan', 'orange'];
  const iconOptions: TabConfig['iconName'][] = ['alert', 'tomorrow', 'waste', 'order', 'production', 'custom'];

  const colorClasses: Record<TabConfig['color'], string> = {
    blue: 'bg-blue-500 border-blue-400',
    rose: 'bg-rose-500 border-rose-400',
    amber: 'bg-amber-500 border-amber-400',
    indigo: 'bg-indigo-500 border-indigo-400',
    emerald: 'bg-emerald-500 border-emerald-400',
    purple: 'bg-purple-500 border-purple-400',
    cyan: 'bg-cyan-500 border-cyan-400',
    orange: 'bg-orange-500 border-orange-400'
  };

  const handleUpdateTabTitle = async (id: string, title: string) => {
    const tab = tabs.find((item) => item.id === id);
    if (!tab || !isCustomTabId(id) || !title.trim()) return;

    setTranslatingTabId(id);
    try {
      const translated = await onTranslateTab({ ...tab, title: title.trim() }, lang);
      const updated = tabs.map((item) => (item.id === id ? translated : item));
      onUpdateTabs(updated);
    } finally {
      setTranslatingTabId(null);
    }
  };

  const handleUpdateTabColor = (id: string, color: TabConfig['color']) => {
    const updated = tabs.map(tab => (tab.id === id ? { ...tab, color } : tab));
    onUpdateTabs(updated);
  };

  const handleUpdateTabIcon = (id: string, iconName: TabConfig['iconName']) => {
    const updated = tabs.map(tab => (tab.id === id ? { ...tab, iconName } : tab));
    onUpdateTabs(updated);
  };

  const handleToggleTabVisibility = (id: string) => {
    const updated = tabs.map(tab => (tab.id === id ? { ...tab, isVisible: !tab.isVisible } : tab));
    onUpdateTabs(updated);
  };

  const handleDeleteTab = (id: string) => {
    if (window.confirm(t.settingsDeleteConfirm || 'Czy na pewno chcesz usunąć tę zakładkę?')) {
      const updated = tabs.filter(tab => tab.id !== id);
      onUpdateTabs(updated);
    }
  };

  const handleAddTab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isSavingTab) return;

    setIsSavingTab(true);
    try {
      const draftTab: TabConfig = {
        id: `CUSTOM_${Date.now()}`,
        title: newTitle.trim(),
        iconName: newIcon,
        color: newColor,
        isVisible: true,
      };

      const translatedTab = await onTranslateTab(draftTab, lang);
      onUpdateTabs([...tabs, translatedTab]);
      setNewTitle('');
      setNewColor('blue');
      setNewIcon('custom');
    } finally {
      setIsSavingTab(false);
    }
  };

  const getEditableTabTitle = (tab: TabConfig) => {
    if (editingTitles[tab.id] !== undefined) return editingTitles[tab.id];
    if (isCustomTabId(tab.id)) return getLocalizedText(tab.title, lang);
    return getTabTitle(tab, lang);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-32 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {t.settingsTitle}
        </h2>
        
        <button
          onClick={onBack}
          className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-sm font-bold border border-slate-700 transition-all shadow-md"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>{t.settingsBack}</span>
        </button>
      </div>

      {/* Tab Management List */}
      <div className="bg-slate-850 rounded-3xl border border-slate-800 p-6 space-y-6 shadow-xl">
        <div className="space-y-4">
          {tabs.map((tab) => (
            <div 
              key={tab.id}
              className={`flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900 border transition-all ${
                tab.isVisible ? 'border-slate-800' : 'border-slate-800/40 opacity-50'
              }`}
            >
              {/* Left Side: Title Input & Vis Toggle */}
              <div className="flex items-center space-x-4 w-full md:w-auto flex-1">
                <button
                  onClick={() => handleToggleTabVisibility(tab.id)}
                  className={`p-2 rounded-xl transition-all ${
                    tab.isVisible 
                      ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30' 
                      : 'bg-slate-800 text-slate-500 border border-slate-700'
                  }`}
                  title={t.settingsVisibilityLabel}
                >
                  {tab.isVisible ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                      <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                      <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .9 0 1.769-.113 2.6-.328z" />
                    </svg>
                  )}
                </button>

                <input 
                  type="text"
                  value={getEditableTabTitle(tab)}
                  readOnly={!isCustomTabId(tab.id)}
                  onChange={(e) => {
                    if (!isCustomTabId(tab.id)) return;
                    setEditingTitles((prev) => ({ ...prev, [tab.id]: e.target.value }));
                  }}
                  onBlur={() => {
                    if (!isCustomTabId(tab.id)) return;
                    const draft = editingTitles[tab.id];
                    if (draft !== undefined) {
                      void handleUpdateTabTitle(tab.id, draft);
                      setEditingTitles((prev) => {
                        const next = { ...prev };
                        delete next[tab.id];
                        return next;
                      });
                    }
                  }}
                  className="bg-slate-950 border border-slate-800 text-white font-bold text-base px-3 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none flex-1 max-w-xs disabled:opacity-60"
                  placeholder={t.settingsTabTitleLabel}
                  disabled={translatingTabId === tab.id}
                />

                <span className="text-xs text-slate-500 font-mono select-none">({tab.id})</span>
              </div>

              {/* Right Side: Color Selector, Icon Selector & Delete */}
              <div className="flex items-center space-x-4 w-full md:w-auto justify-between md:justify-end">
                {/* Icon Selection */}
                <select
                  value={tab.iconName}
                  onChange={(e) => handleUpdateTabIcon(tab.id, e.target.value as TabConfig['iconName'])}
                  className="bg-slate-950 border border-slate-800 text-slate-300 text-xs font-bold px-2 py-2 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {iconOptions.map(opt => (
                    <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                  ))}
                </select>

                {/* Color Dot Selection */}
                <div className="flex items-center space-x-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                  {colorOptions.map((c) => (
                    <button
                      key={c}
                      onClick={() => handleUpdateTabColor(tab.id, c)}
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                        tab.color === c ? 'border-white scale-125 shadow-md' : 'border-transparent opacity-60 hover:opacity-100'
                      } ${colorClasses[c]}`}
                    />
                  ))}
                </div>

                {/* Delete Button */}
                <button
                  onClick={() => handleDeleteTab(tab.id)}
                  className="p-2 bg-red-950/40 hover:bg-red-500/20 text-red-400 hover:text-red-300 rounded-xl transition-all border border-red-500/20 shadow-sm"
                  title="Usuń zakładkę"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add New Tab Section */}
      <div className="bg-slate-850 rounded-3xl border border-slate-800 p-6 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          {t.settingsAddTab}
        </h3>

        <form onSubmit={handleAddTab} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          {/* Title input */}
          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">{t.settingsTabTitleLabel}</label>
            <input
              type="text"
              required
              placeholder="np. Sosy, Desery..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>

          {/* Icon drop down */}
          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">{t.settingsIconLabel}</label>
            <select
              value={newIcon}
              onChange={(e) => setNewIcon(e.target.value as TabConfig['iconName'])}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              {iconOptions.map(opt => (
                <option key={opt} value={opt}>{opt.toUpperCase()}</option>
              ))}
            </select>
          </div>

          {/* Color choice */}
          <div className="space-y-2">
            <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">{t.settingsColorLabel}</label>
            <div className="flex items-center space-x-2 bg-slate-900 p-2.5 rounded-xl border border-slate-700 h-[46px] justify-around">
              {colorOptions.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  className={`w-5 h-5 rounded-full border-2 transition-all ${
                    newColor === c ? 'border-white scale-125 shadow-md' : 'border-transparent opacity-60 hover:opacity-100'
                  } ${colorClasses[c]}`}
                />
              ))}
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={isSavingTab}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold h-[46px] px-6 rounded-xl shadow-lg hover:shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            <span>{isSavingTab ? '...' : t.saveButton}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default SettingsPanel;
