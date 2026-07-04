
import React from 'react';
import { Language } from '../types';
import { translations } from '../translations';
import Logo from './Logo';

interface HeaderProps {
  status: string;
  currentLang: Language;
  onLangChange: (lang: Language) => void;
  onLogout: () => void;
  isAdmin: boolean;
  isAdminView: boolean;
  isHistoryView: boolean;
  isSettingsView: boolean;
  onToggleAdmin: () => void;
  onToggleHistory: () => void;
  onToggleSettings: () => void;
  onGoHome: () => void;
}

const Header: React.FC<HeaderProps> = ({ 
  status, 
  currentLang, 
  onLangChange, 
  onLogout, 
  isAdmin, 
  isAdminView, 
  isHistoryView,
  isSettingsView,
  onToggleAdmin, 
  onToggleHistory,
  onToggleSettings,
  onGoHome
}) => {
  const t = translations[currentLang];

  const getStatusColor = () => {
    switch (status) {
      case 'listening': return 'bg-red-500 animate-pulse';
      case 'processing': return 'bg-emerald-500 animate-bounce';
      case 'connecting': return 'bg-yellow-500 animate-pulse';
      case 'error': return 'bg-red-500';
      default: return 'bg-slate-500';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'listening': return t.statusActive;
      case 'processing': return t.statusProcessing;
      case 'connecting': return t.statusConnecting;
      case 'error': return t.statusError;
      default: return t.statusReady;
    }
  };

  return (
    <header className="bg-slate-800 border-b border-slate-700 px-4 py-2 flex flex-wrap items-center justify-between sticky top-0 z-10 shadow-lg gap-4">
      <div 
        className="flex items-center cursor-pointer hover:opacity-80 transition-opacity" 
        onClick={onGoHome}
      >
        <Logo size="sm" showText={true} />
      </div>
 
      <div className="flex items-center space-x-3">
        <button
            onClick={onToggleHistory}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-full font-bold text-xs uppercase tracking-wider transition-all border ${
              isHistoryView 
                ? 'bg-indigo-600 text-white border-indigo-500' 
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{isHistoryView ? t.adminDashboardButton : t.historyButton}</span>
        </button>

        <button
            onClick={onToggleSettings}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-full font-bold text-xs uppercase tracking-wider transition-all border ${
              isSettingsView 
                ? 'bg-indigo-600 text-white border-indigo-500' 
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>{isSettingsView ? t.adminDashboardButton : t.settingsButton}</span>
        </button>

        {isAdmin && (
          <button
            onClick={onToggleAdmin}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-full font-bold text-xs uppercase tracking-wider transition-all border ${
              isAdminView 
                ? 'bg-indigo-600 text-white border-indigo-500' 
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>{isAdminView ? t.adminDashboardButton : t.adminViewButton}</span>
          </button>
        )}

        <div className="flex items-center space-x-2 bg-slate-900 p-1 rounded-lg border border-slate-700">
          {(['pl', 'en', 'ua'] as Language[]).map(lang => (
            <button
              key={lang}
              onClick={() => onLangChange(lang)}
              className={`px-3 py-1 rounded text-xs font-bold transition-all uppercase ${
                currentLang === lang 
                  ? 'bg-indigo-600 text-white' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
        
        <div className="flex items-center bg-slate-900 rounded-full px-4 py-1.5 border border-slate-700">
          <div className={`w-2 h-2 rounded-full mr-3 ${getStatusColor()}`}></div>
          <span className="text-sm font-medium text-slate-300 whitespace-nowrap hidden md:inline">{getStatusText()}</span>
        </div>

        <button 
          onClick={onLogout}
          className="text-slate-400 hover:text-red-400 p-2 transition-colors flex items-center space-x-2"
          title={t.logoutButton}
        >
          <span className="text-xs font-bold uppercase hidden lg:inline">{t.logoutButton}</span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </button>
      </div>
    </header>
  );
};

export default Header;
