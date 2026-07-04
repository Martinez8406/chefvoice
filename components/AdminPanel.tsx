
import React, { useState } from 'react';
import { Language } from '../types';
import { translations } from '../translations';

interface AdminPanelProps {
  whitelist: string[];
  onAdd: (email: string) => void;
  onRemove: (email: string) => void;
  lang: Language;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ whitelist, onAdd, onRemove, lang }) => {
  const [newEmail, setNewEmail] = useState('');
  const t = translations[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newEmail && !whitelist.includes(newEmail)) {
      onAdd(newEmail);
      setNewEmail('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-800 border border-slate-700 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-slate-700 bg-slate-800/50">
          <h2 className="text-2xl font-bold text-white flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-3 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            {t.adminPanelTitle}
          </h2>
        </div>

        <div className="p-8">
          <form onSubmit={handleSubmit} className="mb-10">
            <label className="block text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">
              {t.adminAddEmail}
            </label>
            <div className="flex gap-3">
              <input 
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="chef@kitchen.com"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
              <button 
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-8 rounded-xl shadow-lg shadow-indigo-600/20 transition-all"
              >
                {t.adminAddButton}
              </button>
            </div>
          </form>

          <div>
            <h3 className="text-sm font-semibold text-slate-400 mb-4 uppercase tracking-wider flex items-center">
              {t.adminWhitelist}
              <span className="ml-3 bg-slate-900 text-indigo-400 px-2 py-0.5 rounded text-xs">
                {whitelist.length}
              </span>
            </h3>
            <div className="space-y-2">
              {whitelist.length === 0 ? (
                <div className="text-slate-500 italic py-4 text-center border-2 border-dashed border-slate-700 rounded-xl">
                  Brak przypisanych adresów email.
                </div>
              ) : (
                whitelist.map(email => (
                  <div 
                    key={email}
                    className="flex items-center justify-between bg-slate-900/50 border border-slate-700/50 p-4 rounded-xl hover:bg-slate-900 transition-all group"
                  >
                    <span className="text-slate-200 font-medium">{email}</span>
                    <button 
                      onClick={() => onRemove(email)}
                      className="text-slate-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 p-1"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
