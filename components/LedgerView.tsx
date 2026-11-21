'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Download, Search, Trash2, X, PlusCircle, Edit3, FileSpreadsheet } from 'lucide-react';
import { BookType, Entry } from '@/lib/types';
import { BOOKS } from '@/lib/rates';
import { f2, rs, dshow, todayISO, round2, mshow } from '@/lib/format';
import { exportSingleSheetExcel } from '@/lib/export';

interface LedgerViewProps {
  book: BookType;
  entries: Entry[];
  onAddEntry: (entry: Omit<Entry, 'id' | 'ts'>) => Promise<void>;
  onUpdateEntry: (id: string, patch: Partial<Entry>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onExportCSV: (filename: string, rows: (string | number)[][]) => void;
  showToast: (msg: string) => void;
}

export default function LedgerView({
  book,
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onExportCSV,
  showToast,
}: LedgerViewProps) {
  const B = BOOKS[book];
  const isExp = B.kind === 'exp';

  // Form state
  const [formData, setFormData] = useState({
    date: '',
    party: '',
    ref: '',
    narr: '',
    debit: '',
    credit: '',
  });
  const [todayStr, setTodayStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit Modal State
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [editFormData, setEditFormData] = useState({
    date: '',
    party: '',
    ref: '',
    narr: '',
    debit: '',
    credit: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedParty, setSelectedParty] = useState('');
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const td = todayISO();
    setTodayStr(td);
    setFormData((prev) => (prev.date ? prev : { ...prev, date: td }));
  }, []);

  // Filter entries for this book only and sort by date ascending for proper running balances
  const bookEntries = useMemo(() => {
    return entries
      .filter((e) => e.book === book)
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ts || 0) - (b.ts || 0));
  }, [entries, book]);

  // Autocomplete party options
  const partyOptions = useMemo(() => {
    const set = new Set<string>();
    bookEntries.forEach((e) => {
      const p = (e.party || '').trim();
      if (p) set.add(p);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bookEntries]);

  // Party balance aggregation for sidebar
  const partyBalances = useMemo(() => {
    const map = new Map<string, { name: string; balance: number; thisMonth: number }>();
    const currentMonth = todayStr ? todayStr.slice(0, 7) : '';

    bookEntries.forEach((e) => {
      const name = (e.party || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      const curr = map.get(key) || { name, balance: 0, thisMonth: 0 };
      const dr = Number(e.debit) || 0;
      const cr = Number(e.credit) || 0;
      curr.balance = round2(curr.balance + dr - cr);
      if (currentMonth && (e.date || '').startsWith(currentMonth)) {
        curr.thisMonth = round2(curr.thisMonth + dr);
      }
      map.set(key, curr);
    });

    return Array.from(map.values()).sort((a, b) => {
      if (isExp) return b.balance - a.balance;
      return Math.abs(b.balance) - Math.abs(a.balance);
    });
  }, [bookEntries, isExp, todayStr]);

  // Running balance calculation
  const rowsWithBalance = useMemo(() => {
    const targetRows = selectedParty
      ? bookEntries.filter((e) => e.party.toLowerCase() === selectedParty.toLowerCase())
      : bookEntries;

    let running = 0;
    const computed = targetRows.map((e) => {
      const dr = Number(e.debit) || 0;
      const cr = Number(e.credit) || 0;
      running = round2(running + dr - cr);
      return {
        ...e,
        runningBalance: running,
      };
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return computed.filter(
        (e) =>
          e.party.toLowerCase().includes(q) ||
          (e.narr && e.narr.toLowerCase().includes(q)) ||
          (e.ref && e.ref.toLowerCase().includes(q))
      );
    }

    return computed;
  }, [bookEntries, selectedParty, searchQuery]);

  // KPI Calculations
  const stats = useMemo(() => {
    const activeRows = selectedParty
      ? bookEntries.filter((e) => e.party.toLowerCase() === selectedParty.toLowerCase())
      : bookEntries;

    const currentMonth = todayStr ? todayStr.slice(0, 7) : '';
    const today = todayStr;

    const totalDr = round2(activeRows.reduce((sum, e) => sum + (Number(e.debit) || 0), 0));
    const totalCr = round2(activeRows.reduce((sum, e) => sum + (Number(e.credit) || 0), 0));
    const balance = round2(totalDr - totalCr);

    const monthDr = round2(
      activeRows
        .filter((e) => currentMonth && (e.date || '').startsWith(currentMonth))
        .reduce((sum, e) => sum + (Number(e.debit) || 0), 0)
    );

    const todayDr = round2(
      activeRows
        .filter((e) => e.date === today)
        .reduce((sum, e) => sum + (Number(e.debit) || 0), 0)
    );

    return { totalDr, totalCr, balance, monthDr, todayDr, count: activeRows.length };
  }, [bookEntries, selectedParty, todayStr]);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const dr = round2(formData.debit);
    const cr = isExp ? 0 : round2(formData.credit);
    const party = formData.party.trim();

    if (!party) {
      showToast(`Please enter ${B.party.toLowerCase()}`);
      return;
    }

    if (dr <= 0 && cr <= 0) {
      showToast('Please enter an amount in debit or credit');
      return;
    }

    setSubmitting(true);
    try {
      await onAddEntry({
        book,
        date: formData.date || todayStr,
        party,
        ref: formData.ref.trim(),
        narr: formData.narr.trim(),
        debit: dr,
        credit: cr,
      });

      setFormData({
        date: todayStr,
        party: '',
        ref: '',
        narr: '',
        debit: '',
        credit: '',
      });
      showToast('Entry added and saved');
    } catch {
      showToast('Failed to add entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (entry: Entry) => {
    setEditingEntry(entry);
    setEditFormData({
      date: entry.date,
      party: entry.party,
      ref: entry.ref || '',
      narr: entry.narr || '',
      debit: entry.debit ? String(entry.debit) : '',
      credit: entry.credit ? String(entry.credit) : '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;

    const party = editFormData.party.trim();
    if (!party) {
      showToast('Party / Head is required');
      return;
    }

    const dr = round2(editFormData.debit);
    const cr = isExp ? 0 : round2(editFormData.credit);

    if (dr <= 0 && cr <= 0) {
      showToast('Enter a valid amount');
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdateEntry(editingEntry.id, {
        date: editFormData.date || editingEntry.date,
        party,
        ref: editFormData.ref.trim(),
        narr: editFormData.narr.trim(),
        debit: dr,
        credit: cr,
      });

      setEditingEntry(null);
      showToast('Entry updated successfully');
    } catch {
      showToast('Failed to update entry');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (armedDeleteId === id) {
      try {
        await onDeleteEntry(id);
        showToast('Entry deleted');
        setArmedDeleteId(null);
      } catch {
        showToast('Failed to delete entry');
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => {
        setArmedDeleteId((curr) => (curr === id ? null : curr));
      }, 3000);
    }
  };

  const handleExportCSV = () => {
    let run = 0;
    const headers = ['Date', B.party, 'Reference', 'Narration', B.dr, B.cr || 'Credit', isExp ? 'Running Total' : 'Balance'];
    const rows = bookEntries.map((e) => {
      run = round2(run + (Number(e.debit) || 0) - (Number(e.credit) || 0));
      return [
        e.date,
        e.party,
        e.ref || '',
        e.narr || '',
        e.debit ? round2(e.debit) : '',
        e.credit ? round2(e.credit) : '',
        run,
      ];
    });

    onExportCSV(`${book}-ledger-${todayStr || 'export'}.csv`, [headers, ...rows]);
  };

  const handleExportExcel = () => {
    let run = 0;
    const headers = ['Date', B.party, 'Reference', 'Narration', B.dr, B.cr || 'Credit', isExp ? 'Running Total' : 'Balance'];
    const rows = bookEntries.map((e) => {
      run = round2(run + (Number(e.debit) || 0) - (Number(e.credit) || 0));
      return [
        e.date,
        e.party,
        e.ref || '',
        e.narr || '',
        Number(e.debit) || 0,
        Number(e.credit) || 0,
        run,
      ];
    });

    exportSingleSheetExcel(`${book}-ledger-${todayStr || 'export'}.xlsx`, B.title, headers, rows);
    showToast(`Excel spreadsheet exported for ${B.title}`);
  };

  return (
    <div className="space-y-6">
      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {isExp ? (
          <>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                Total Spent
              </div>
              <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
                {rs(stats.totalDr)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {selectedParty ? `Head: ${selectedParty}` : `${stats.count} entries`}
              </div>
            </div>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                This Month
              </div>
              <div className="font-mono text-2xl font-bold mt-1 text-[var(--neg)]">
                {rs(stats.monthDr)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {mshow(todayStr ? todayStr.slice(0, 7) : '')}
              </div>
            </div>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                Today
              </div>
              <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
                {rs(stats.todayDr)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {dshow(todayStr) || '--'}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                {B.dr}
              </div>
              <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
                {rs(stats.totalDr)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {selectedParty ? `Party: ${selectedParty}` : `${stats.count} entries`}
              </div>
            </div>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                {B.cr}
              </div>
              <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
                {rs(stats.totalCr)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {stats.totalDr > 0 ? `${Math.round((stats.totalCr / stats.totalDr) * 100)}% recovered` : 'Collections'}
              </div>
            </div>
            <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
                {B.bal}
              </div>
              <div
                className={`font-mono text-2xl font-bold mt-1 ${
                  stats.balance > 0 && B.kind === 'party'
                    ? 'text-[var(--neg)]'
                    : stats.balance >= 0
                    ? 'text-[var(--pos)]'
                    : 'text-[var(--neg)]'
                }`}
              >
                {rs(stats.balance)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1">
                {B.kind === 'party'
                  ? stats.balance > 0
                    ? 'Amount to receive'
                    : stats.balance < 0
                    ? 'Advance received'
                    : 'Settled'
                  : stats.balance < 0
                  ? 'Overdrawn'
                  : 'Cash in hand'}
              </div>
            </div>
          </>
        )}
      </div>

      {/* New Entry Form */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-5 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--ink)] mb-3.5 flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-[var(--accent)]" />
          <span>New Entry in {B.title}</span>
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Date
            </label>
            <input
              type="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              {B.party}
            </label>
            <input
              type="text"
              list={`parties-${book}`}
              required
              placeholder={B.kind === 'party' ? 'Type or pick party' : 'Type or pick head'}
              value={formData.party}
              onChange={(e) => setFormData({ ...formData, party: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
            <datalist id={`parties-${book}`}>
              {partyOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Reference
            </label>
            <input
              type="text"
              placeholder="Bill / voucher #"
              value={formData.ref}
              onChange={(e) => setFormData({ ...formData, ref: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Narration
            </label>
            <input
              type="text"
              placeholder="Details / remarks"
              value={formData.narr}
              onChange={(e) => setFormData({ ...formData, narr: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              {B.dr}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0.00"
              value={formData.debit}
              onChange={(e) => setFormData({ ...formData, debit: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          {B.cr ? (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                {B.cr}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                placeholder="0.00"
                value={formData.credit}
                onChange={(e) => setFormData({ ...formData, credit: e.target.value })}
                className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
              />
            </div>
          ) : null}

          <div className={`${!B.cr ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[var(--accent)] hover:brightness-105 text-[var(--accent-ink)] font-bold text-sm px-4 py-2 rounded-lg shadow-sm transition-all"
            >
              {submitting ? 'Adding...' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>

      {/* Main Split: Entries Table on Left, Party Balances on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Table Column */}
        <div className="lg:col-span-3 bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] flex items-center justify-between gap-3 flex-wrap bg-[var(--soft)]/50">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-base text-[var(--ink)]">{B.title}</h3>
              {selectedParty && (
                <div className="flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-ink)] px-2.5 py-0.5 rounded-full text-xs font-semibold">
                  <span>Filtered: {selectedParty}</span>
                  <button
                    onClick={() => setSelectedParty('')}
                    className="hover:opacity-75"
                    title="Clear filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="text"
                  placeholder="Search narration or ref..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[var(--panel)] border border-[var(--line)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--focus)] w-40 sm:w-52"
                />
              </div>

              <button
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 bg-green-700 hover:bg-green-800 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
                title="Download Excel spreadsheet"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 bg-transparent border border-[var(--line)] hover:bg-[var(--soft)] text-[var(--ink)] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px] tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">{B.party}</th>
                  <th className="py-2.5 px-3">Ref</th>
                  <th className="py-2.5 px-3">Narration</th>
                  <th className="py-2.5 px-3 text-right num">{B.dr}</th>
                  {B.cr && <th className="py-2.5 px-3 text-right num">{B.cr}</th>}
                  <th className="py-2.5 px-3 text-right num">{isExp ? 'Running Total' : 'Balance'}</th>
                  <th className="py-2.5 px-2 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rowsWithBalance.length > 0 ? (
                  [...rowsWithBalance].reverse().map((e) => (
                    <tr key={e.id} className="hover:bg-[var(--soft)]/60 transition-colors">
                      <td className="py-2.5 px-3 whitespace-nowrap text-[var(--muted)] font-mono">
                        {dshow(e.date)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink)] max-w-[180px] truncate">
                        {e.party}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--muted)] font-mono whitespace-nowrap">
                        {e.ref || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--ink)] max-w-[200px] truncate">
                        {e.narr || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right num font-medium text-[var(--ink)]">
                        {e.debit ? f2(e.debit) : '-'}
                      </td>
                      {B.cr && (
                        <td className="py-2.5 px-3 text-right num font-medium text-[var(--pos)]">
                          {e.credit ? f2(e.credit) : '-'}
                        </td>
                      )}
                      <td
                        className={`py-2.5 px-3 text-right num font-bold ${
                          e.runningBalance > 0 && B.kind === 'party'
                            ? 'text-[var(--neg)]'
                            : e.runningBalance >= 0
                            ? 'text-[var(--pos)]'
                            : 'text-[var(--neg)]'
                        }`}
                      >
                        {f2(e.runningBalance)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEdit(e)}
                            className="p-1 text-[var(--focus)] hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded transition-colors"
                            title="Edit entry"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(e.id)}
                            className={`p-1 rounded text-xs transition-colors ${
                              armedDeleteId === e.id
                                ? 'bg-red-600 text-white font-bold px-1.5'
                                : 'text-[var(--neg)] hover:bg-red-50 dark:hover:bg-red-950/30'
                            }`}
                            title="Delete entry"
                          >
                            {armedDeleteId === e.id ? 'Sure?' : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={B.cr ? 8 : 7} className="text-center py-8 text-[var(--muted)]">
                      {bookEntries.length
                        ? 'No entries match this filter or search.'
                        : 'No entries recorded in this ledger yet. Add the first one using the form above.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar: Balances breakdown */}
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-3.5 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center justify-between">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
              {isExp ? 'By Expense Head' : B.kind === 'party' ? 'Outstanding by Party' : 'Balance by Name'}
            </h3>
            {selectedParty && (
              <button
                onClick={() => setSelectedParty('')}
                className="text-[11px] font-semibold text-[var(--focus)] hover:underline"
              >
                Show All
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--line)] max-h-[550px] overflow-y-auto">
            {partyBalances.length > 0 ? (
              partyBalances.map((p) => {
                const isSelected = selectedParty.toLowerCase() === p.name.toLowerCase();
                return (
                  <div
                    key={p.name}
                    onClick={() => setSelectedParty(isSelected ? '' : p.name)}
                    className={`p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent)]/15 font-semibold border-l-4 border-[var(--accent)]'
                        : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="text-xs truncate font-medium text-[var(--ink)]">
                      {p.name}
                    </div>
                    <div
                      className={`text-xs num font-mono font-bold whitespace-nowrap ${
                        p.balance > 0 && B.kind === 'party'
                          ? 'text-[var(--neg)]'
                          : 'text-[var(--pos)]'
                      }`}
                    >
                      {f2(p.balance)}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-6 text-center text-xs text-[var(--muted)]">
                Nothing to list yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h4 className="font-extrabold text-base text-[var(--ink)] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[var(--focus)]" />
                <span>Edit Entry ({B.title})</span>
              </h4>
              <button
                onClick={() => setEditingEntry(null)}
                className="text-lg font-bold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={editFormData.date}
                  onChange={(e) => setEditFormData({ ...editFormData, date: e.target.value })}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                  {B.party}
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.party}
                  onChange={(e) => setEditFormData({ ...editFormData, party: e.target.value })}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    Reference
                  </label>
                  <input
                    type="text"
                    value={editFormData.ref}
                    onChange={(e) => setEditFormData({ ...editFormData, ref: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    Narration
                  </label>
                  <input
                    type="text"
                    value={editFormData.narr}
                    onChange={(e) => setEditFormData({ ...editFormData, narr: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    {B.dr}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editFormData.debit}
                    onChange={(e) => setEditFormData({ ...editFormData, debit: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
                {B.cr && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                      {B.cr}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={editFormData.credit}
                      onChange={(e) => setEditFormData({ ...editFormData, credit: e.target.value })}
                      className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2 border border-[var(--line)] rounded-lg text-xs font-semibold hover:bg-[var(--soft)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-[var(--accent)] text-[var(--accent-ink)] font-bold rounded-lg text-xs hover:brightness-105 shadow-sm"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
