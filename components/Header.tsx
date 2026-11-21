'use client';

import React, { useState, useEffect } from 'react';
import { Moon, Sun, CheckCircle2, AlertCircle, RefreshCw, FileSpreadsheet } from 'lucide-react';

interface HeaderProps {
  currentView: string;
  onNavigate: (view: string) => void;
  syncStatus: 'saved' | 'syncing' | 'error' | 'local';
  onDownloadAllExcel?: () => void;
}

export const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'bill', label: 'Credit Bill' },
  { id: 'tea', label: 'Tea Ledger' },
  { id: 'malka', label: 'Malka Ledger' },
  { id: 'soap', label: 'Soap Ledger' },
  { id: 'dlcash', label: 'DL Cash' },
  { id: 'cash', label: 'Cash Ledger' },
  { id: 'expense', label: 'Expenses' },
  { id: 'teaflow', label: 'Tea Flow' },
  { id: 'malkaflow', label: 'Malka Flow' },
  { id: 'cheques', label: 'Chq in Hand' },
  { id: 'rates', label: 'Rate List' },
  { id: 'summary', label: 'Summary' },
  { id: 'import', label: 'Import & Backup' },
];

export default function Header({ currentView, onNavigate, syncStatus, onDownloadAllExcel }: HeaderProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = localStorage.getItem('ma-theme');
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setTheme('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      setTheme('light');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('ma-theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const currentLabel = NAV_ITEMS.find((n) => n.id === currentView)?.label || 'Home';

  return (
    <header className="sticky top-0 z-30 bg-[var(--brand)] text-[var(--brand-ink)] shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="text-lg font-extrabold text-[var(--accent)] tracking-wider hover:opacity-90 font-display transition-opacity"
          >
            M.A FIROZ &amp; CO
          </button>
          <span className="text-sm font-medium opacity-75">/</span>
          <span className="text-sm font-semibold tracking-wide opacity-90">{currentLabel}</span>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          {/* Quick full Excel workbook download */}
          {onDownloadAllExcel && (
            <button
              onClick={onDownloadAllExcel}
              className="inline-flex items-center gap-1.5 bg-green-700 hover:bg-green-600 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm transition-colors"
              title="Download entire business ledger as a multi-sheet Excel file"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export All to Excel</span>
            </button>
          )}

          {/* Sync indicator */}
          <div className="flex items-center gap-1.5 opacity-90 bg-black/20 px-2.5 py-1 rounded-full">
            {syncStatus === 'saved' && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4CC38A]" />
                <span className="text-[#4CC38A]">Saved</span>
              </>
            )}
            {syncStatus === 'syncing' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] animate-spin" />
                <span className="text-[var(--accent)]">Syncing...</span>
              </>
            )}
            {syncStatus === 'error' && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-[#FF8F77]" />
                <span className="text-[#FF8F77]">Connection Issue</span>
              </>
            )}
            {syncStatus === 'local' && (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Local</span>
              </>
            )}
          </div>

          {/* Theme switcher */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/90 transition-colors"
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[var(--accent)]" />}
          </button>
        </div>
      </div>

      {/* Module chips scrollable bar */}
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
        {NAV_ITEMS.map((item) => {
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex-none px-3 py-1 rounded-full text-xs font-medium tracking-wide transition-all ${
                isActive
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold shadow-sm'
                  : 'text-white/80 border border-white/20 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
