'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Header from '@/components/Header';
import HomeView from '@/components/HomeView';
import LedgerView from '@/components/LedgerView';
import BillView from '@/components/BillView';
import ChequesView from '@/components/ChequesView';
import RatesView from '@/components/RatesView';
import FlowView from '@/components/FlowView';
import SummaryView from '@/components/SummaryView';
import ImportBackupView from '@/components/ImportBackupView';

import { BookType, Entry, Bill, Cheque, RateListStore } from '@/lib/types';
import { exportCompleteBusinessWorkbook } from '@/lib/export';

export default function AccountsDesk() {
  const [currentView, setCurrentView] = useState('home');
  const [, setActivePartyFilter] = useState('');
  const [syncStatus, setSyncStatus] = useState<'saved' | 'syncing' | 'error' | 'local'>('syncing');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // App data state
  const [entries, setEntries] = useState<Entry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [cheques, setCheques] = useState<Cheque[]>([]);
  const [rates, setRates] = useState<{ pr: RateListStore; std: RateListStore }>({
    pr: { items: [], notes: [] },
    std: { items: [], notes: [] },
  });
  const [stats, setStats] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Fetch all data from server with cache-busting
  const loadData = useCallback(async () => {
    try {
      setSyncStatus('syncing');
      const t = Date.now();
      const [resEntries, resBills, resCheques, resRates, resStats] = await Promise.all([
        fetch(`/api/entries?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/bills?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/cheques?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/rates?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/stats?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
      ]);

      if (resEntries.success) setEntries(resEntries.data || []);
      if (resBills.success) setBills(resBills.data || []);
      if (resCheques.success) setCheques(resCheques.data || []);
      if (resRates.success) setRates(resRates.data || { pr: { items: [], notes: [] }, std: { items: [], notes: [] } });
      if (resStats.success) setStats(resStats.data || null);

      setSyncStatus('saved');
    } catch (err) {
      console.error('Error fetching data from accounts API:', err);
      setSyncStatus('error');
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh stats in background after any modification
  const refreshStatsOnly = useCallback(async () => {
    try {
      const resStats = await fetch(`/api/stats?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
      if (resStats.success) setStats(resStats.data);
      setSyncStatus('saved');
    } catch {
      // background update failed silently
    }
  }, []);

  // Mount effect & URL hash listener
  useEffect(() => {
    loadData();

    const handleHashChange = () => {
      const hash = window.location.hash.slice(1);
      if (hash) {
        setCurrentView(hash);
      } else {
        setCurrentView('home');
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [loadData]);

  // Navigate view
  const handleNavigate = (view: string, party?: string) => {
    setCurrentView(view);
    window.location.hash = view;
    if (party) {
      setActivePartyFilter(party);
    } else {
      setActivePartyFilter('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // CSV Export utility
  const handleExportCSV = (filename: string, rows: (string | number)[][]) => {
    const csvContent = rows
      .map((r) =>
        r
          .map((c) => {
            const str = String(c ?? '');
            return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
          })
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  };

  // Download entire business workbook as Excel (.xlsx)
  const handleDownloadAllExcel = () => {
    try {
      exportCompleteBusinessWorkbook({
        entries,
        cheques,
        bills,
        rates,
      });
      showToast('Downloaded full business Excel workbook');
    } catch (err) {
      console.error(err);
      showToast('Failed to generate full Excel workbook');
    }
  };

  // --- Real-Time Mutators with Instant Optimistic UI Updates ---

  const handleAddEntry = async (entryData: Omit<Entry, 'id' | 'ts'>) => {
    setSyncStatus('syncing');
    const res = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entryData),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error);

    // Instant real-time UI update
    setEntries((prev) => [...prev, data.data]);
    refreshStatsOnly();
  };

  const handleUpdateEntry = async (id: string, patch: Partial<Entry>) => {
    setSyncStatus('syncing');
    // Optimistic instant update
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));

    const res = await fetch('/api/entries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }

    setEntries((prev) => prev.map((e) => (e.id === id ? data.data : e)));
    refreshStatsOnly();
  };

  const handleDeleteEntry = async (id: string) => {
    setSyncStatus('syncing');
    // Optimistic instant removal
    setEntries((prev) => prev.filter((e) => e.id !== id));

    const res = await fetch(`/api/entries?id=${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }
    refreshStatsOnly();
  };

  const handleSaveBill = async (billData: {
    party: string;
    book: 'tea' | 'malka' | 'soap';
    date: string;
    list: 'pr' | 'std';
    basis: string;
    lines: { pid: string; name: string; qty: number; rate: number }[];
    disc: number;
  }) => {
    setSyncStatus('syncing');
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(billData),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error);

    // Instant real-time UI update: add bill AND linked ledger entry!
    if (data.data?.bill) {
      setBills((prev) => [data.data.bill, ...prev]);
    }
    if (data.data?.entry) {
      setEntries((prev) => [...prev, data.data.entry]);
    }
    refreshStatsOnly();
  };

  const handleDeleteBill = async (id: string) => {
    setSyncStatus('syncing');
    const billToDelete = bills.find((b) => b.id === id);

    // Optimistic instant removal from bills and linked ledger entry
    setBills((prev) => prev.filter((b) => b.id !== id));
    if (billToDelete?.no) {
      setEntries((prev) => prev.filter((e) => !(e.billNo === billToDelete.no && e.book === billToDelete.book)));
    }

    const res = await fetch(`/api/bills?id=${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }
    refreshStatsOnly();
  };

  const handleAddCheque = async (chqData: Omit<Cheque, 'id' | 'ts'>) => {
    setSyncStatus('syncing');
    const res = await fetch('/api/cheques', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chqData),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error);

    // Instant real-time UI update
    setCheques((prev) => [...prev, data.data]);
    refreshStatsOnly();
  };

  const handleUpdateCheque = async (id: string, patch: Partial<Cheque>) => {
    setSyncStatus('syncing');
    // Optimistic update
    setCheques((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

    const res = await fetch('/api/cheques', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }

    setCheques((prev) => prev.map((c) => (c.id === id ? data.data : c)));
    refreshStatsOnly();
  };

  const handleDeleteCheque = async (id: string) => {
    setSyncStatus('syncing');
    // Optimistic instant removal
    setCheques((prev) => prev.filter((c) => c.id !== id));

    const res = await fetch(`/api/cheques?id=${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }
    refreshStatsOnly();
  };

  const handleSaveRates = async (key: 'pr' | 'std', store: RateListStore) => {
    setSyncStatus('syncing');
    // Optimistic instant update
    setRates((prev) => ({ ...prev, [key]: store }));

    const res = await fetch('/api/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, items: store.items, notes: store.notes }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      await loadData();
      throw new Error(data.error);
    }

    setRates((prev) => ({ ...prev, [key]: data.data }));
    setSyncStatus('saved');
  };

  // Distinct parties for datalists
  const allParties = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      const p = (e.party || '').trim();
      if (p) set.add(p);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  // Typed stats
  const typedStats = stats as {
    books?: Record<BookType, { dr: number; cr: number; bal: number; count: number }>;
    cheques?: Record<string, { count: number; amount: number }>;
    receivable?: number;
    cashInHand?: number;
    chequesInHand?: number;
    readyToBank?: number;
    expenseThisMonth?: number;
    totalExpense?: number;
    totalBills?: number;
    totalBilledAmount?: number;
    topParties?: { party: string; book: BookType; balance: number }[];
    topExpenseHeads?: { name: string; thisMonth: number; allTime: number }[];
    teaFlow?: { month: string; label: string; open: number; dr: number; cr: number; close: number }[];
    malkaFlow?: { month: string; label: string; open: number; dr: number; cr: number; close: number }[];
  } | null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Sticky Header with navigation chips & 1-click Excel export */}
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        syncStatus={syncStatus}
        onDownloadAllExcel={handleDownloadAllExcel}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {currentView === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            stats={typedStats}
            loading={loading}
          />
        )}

        {(currentView === 'tea' ||
          currentView === 'malka' ||
          currentView === 'soap' ||
          currentView === 'dlcash' ||
          currentView === 'cash' ||
          currentView === 'expense') && (
          <LedgerView
            book={currentView as BookType}
            entries={entries}
            onAddEntry={handleAddEntry}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onExportCSV={handleExportCSV}
            showToast={showToast}
          />
        )}

        {currentView === 'bill' && (
          <BillView
            bills={bills}
            rates={rates}
            parties={allParties}
            onSaveBill={handleSaveBill}
            onDeleteBill={handleDeleteBill}
            showToast={showToast}
          />
        )}

        {currentView === 'cheques' && (
          <ChequesView
            cheques={cheques}
            parties={allParties}
            onAddCheque={handleAddCheque}
            onUpdateCheque={handleUpdateCheque}
            onDeleteCheque={handleDeleteCheque}
            onExportCSV={handleExportCSV}
            showToast={showToast}
          />
        )}

        {currentView === 'rates' && (
          <RatesView
            rates={rates}
            onSaveRates={handleSaveRates}
            onExportCSV={handleExportCSV}
            showToast={showToast}
          />
        )}

        {currentView === 'teaflow' && (
          <FlowView
            title="Tea Flow"
            flowData={typedStats?.teaFlow || []}
            totalDr={typedStats?.books?.tea?.dr ?? 0}
            totalCr={typedStats?.books?.tea?.cr ?? 0}
            balance={typedStats?.books?.tea?.bal ?? 0}
            count={typedStats?.books?.tea?.count ?? 0}
          />
        )}

        {currentView === 'malkaflow' && (
          <FlowView
            title="Malka Flow"
            flowData={typedStats?.malkaFlow || []}
            totalDr={typedStats?.books?.malka?.dr ?? 0}
            totalCr={typedStats?.books?.malka?.cr ?? 0}
            balance={typedStats?.books?.malka?.bal ?? 0}
            count={typedStats?.books?.malka?.count ?? 0}
          />
        )}

        {currentView === 'summary' && (
          <SummaryView
            stats={typedStats}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'import' && (
          <ImportBackupView
            onRefreshAll={loadData}
            onExportCSV={handleExportCSV}
            showToast={showToast}
          />
        )}
      </main>

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[var(--brand)] text-[var(--brand-ink)] px-5 py-2.5 rounded-xl shadow-2xl text-xs font-semibold tracking-wide border border-white/10 flex items-center gap-2 animate-bounce">
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
