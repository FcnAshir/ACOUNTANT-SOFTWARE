'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Download, Trash2, CheckCircle2, Clock, AlertTriangle, XCircle, PlusCircle, Edit3, FileSpreadsheet } from 'lucide-react';
import { Cheque, ChequeStatus } from '@/lib/types';
import { f2, rs, dshow, todayISO, round2, pad } from '@/lib/format';
import { exportSingleSheetExcel } from '@/lib/export';

interface ChequesViewProps {
  cheques: Cheque[];
  parties: string[];
  onAddCheque: (data: Omit<Cheque, 'id' | 'ts'>) => Promise<void>;
  onUpdateCheque: (id: string, patch: Partial<Cheque>) => Promise<void>;
  onDeleteCheque: (id: string) => Promise<void>;
  onExportCSV: (filename: string, rows: (string | number)[][]) => void;
  showToast: (msg: string) => void;
}

export default function ChequesView({
  cheques,
  parties,
  onAddCheque,
  onUpdateCheque,
  onDeleteCheque,
  onExportCSV,
  showToast,
}: ChequesViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ChequeStatus>('All');
  const [formData, setFormData] = useState({
    date: '',
    party: '',
    no: '',
    bank: '',
    amount: '',
    due: '',
  });
  const [todayStr, setTodayStr] = useState('');
  const [soonStr, setSoonStr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  // Edit modal state
  const [editingCheque, setEditingCheque] = useState<Cheque | null>(null);
  const [editFormData, setEditFormData] = useState({
    date: '',
    party: '',
    no: '',
    bank: '',
    amount: '',
    due: '',
    status: 'In hand' as ChequeStatus,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    const td = todayISO();
    setTodayStr(td);
    const soonDate = new Date(Date.now() + 3 * 864e5);
    setSoonStr(`${soonDate.getFullYear()}-${pad(soonDate.getMonth() + 1)}-${pad(soonDate.getDate())}`);
    setFormData((prev) => (prev.date ? prev : { ...prev, date: td }));
  }, []);

  // Cheque stats breakdown
  const stats = useMemo(() => {
    const summary: Record<ChequeStatus, { count: number; amount: number }> = {
      'In hand': { count: 0, amount: 0 },
      Deposited: { count: 0, amount: 0 },
      Cleared: { count: 0, amount: 0 },
      Bounced: { count: 0, amount: 0 },
    };

    cheques.forEach((c) => {
      const st = c.status || 'In hand';
      if (summary[st]) {
        summary[st].count++;
        summary[st].amount = round2(summary[st].amount + (Number(c.amount) || 0));
      }
    });

    return summary;
  }, [cheques]);

  // Filtered cheques list
  const filteredCheques = useMemo(() => {
    return cheques
      .filter((c) => (statusFilter === 'All' ? true : (c.status || 'In hand') === statusFilter))
      .sort(
        (a, b) =>
          (a.due || '9999').localeCompare(b.due || '9999') ||
          (a.date || '').localeCompare(b.date || '') ||
          b.ts - a.ts
      );
  }, [cheques, statusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanParty = formData.party.trim();
    const amt = round2(formData.amount);

    if (!cleanParty) {
      showToast('Please enter the party name');
      return;
    }

    if (amt <= 0) {
      showToast('Enter a valid cheque amount');
      return;
    }

    setSubmitting(true);
    try {
      await onAddCheque({
        date: formData.date || todayStr,
        party: cleanParty,
        no: formData.no.trim(),
        bank: formData.bank.trim(),
        amount: amt,
        due: formData.due || '',
        status: 'In hand',
      });

      setFormData({
        date: todayStr,
        party: '',
        no: '',
        bank: '',
        amount: '',
        due: '',
      });
      showToast('Cheque added successfully');
    } catch {
      showToast('Failed to add cheque');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (c: Cheque) => {
    setEditingCheque(c);
    setEditFormData({
      date: c.date,
      party: c.party,
      no: c.no || '',
      bank: c.bank || '',
      amount: String(c.amount || ''),
      due: c.due || '',
      status: c.status || 'In hand',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCheque) return;

    const party = editFormData.party.trim();
    const amt = round2(editFormData.amount);

    if (!party) {
      showToast('Party name is required');
      return;
    }

    if (amt <= 0) {
      showToast('Enter a valid amount');
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdateCheque(editingCheque.id, {
        date: editFormData.date || editingCheque.date,
        party,
        no: editFormData.no.trim(),
        bank: editFormData.bank.trim(),
        amount: amt,
        due: editFormData.due || '',
        status: editFormData.status,
      });

      setEditingCheque(null);
      showToast('Cheque updated successfully');
    } catch {
      showToast('Failed to update cheque');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: ChequeStatus) => {
    try {
      await onUpdateCheque(id, { status: newStatus });
      showToast(`Cheque status: ${newStatus}`);
    } catch {
      showToast('Failed to update status');
    }
  };

  const handleDelete = async (id: string) => {
    if (armedDeleteId === id) {
      try {
        await onDeleteCheque(id);
        showToast('Cheque removed');
        setArmedDeleteId(null);
      } catch {
        showToast('Failed to delete cheque');
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => {
        setArmedDeleteId((curr) => (curr === id ? null : curr));
      }, 3000);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Received Date', 'Party', 'Cheque No', 'Bank', 'Amount', 'Due Date', 'Status'];
    const rows = cheques.map((c) => [
      c.date,
      c.party,
      c.no || '',
      c.bank || '',
      c.amount,
      c.due || '',
      c.status || 'In hand',
    ]);
    onExportCSV(`cheques-${todayStr || 'export'}.csv`, [headers, ...rows]);
  };

  const handleExportExcel = () => {
    const headers = ['Received Date', 'Party', 'Cheque No', 'Bank', 'Amount', 'Due Date', 'Status'];
    const rows = cheques.map((c) => [
      c.date,
      c.party,
      c.no || '',
      c.bank || '',
      Number(c.amount) || 0,
      c.due || '',
      c.status || 'In hand',
    ]);
    exportSingleSheetExcel(`cheques-${todayStr || 'export'}.xlsx`, 'Cheques in Hand', headers, rows);
    showToast('Exported Cheques to Excel');
  };

  const today = todayStr;
  const soonISO = soonStr;

  return (
    <div className="space-y-6">
      {/* 4 Status KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)] flex items-center justify-between">
            <span>In Hand</span>
            <Clock className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {rs(stats['In hand'].amount)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {stats['In hand'].count} cheque{stats['In hand'].count === 1 ? '' : 's'} awaiting deposit
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)] flex items-center justify-between">
            <span>Deposited</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {rs(stats['Deposited'].amount)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {stats['Deposited'].count} in clearing
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)] flex items-center justify-between">
            <span>Cleared</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--pos)]" />
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
            {rs(stats['Cleared'].amount)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {stats['Cleared'].count} successfully cleared
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)] flex items-center justify-between">
            <span>Bounced</span>
            <XCircle className="w-4 h-4 text-[var(--neg)]" />
          </div>
          <div className={`font-mono text-2xl font-bold mt-1 ${stats['Bounced'].amount > 0 ? 'text-[var(--neg)]' : 'text-[var(--ink)]'}`}>
            {rs(stats['Bounced'].amount)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {stats['Bounced'].count} returned unpaid
          </div>
        </div>
      </div>

      {/* Record Cheque Form */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-5 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--ink)] mb-3.5 flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-[var(--accent)]" />
          <span>Record a Cheque</span>
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Received Date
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
              Party Name
            </label>
            <input
              type="text"
              list="chq-parties"
              required
              placeholder="Party name"
              value={formData.party}
              onChange={(e) => setFormData({ ...formData, party: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
            <datalist id="chq-parties">
              {parties.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Cheque No
            </label>
            <input
              type="text"
              placeholder="e.g. 004812"
              value={formData.no}
              onChange={(e) => setFormData({ ...formData, no: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Bank
            </label>
            <input
              type="text"
              placeholder="HBL / MCB / Meezan"
              value={formData.bank}
              onChange={(e) => setFormData({ ...formData, bank: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Amount
            </label>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              required
              placeholder="0.00"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
              Cheque Date (Due)
            </label>
            <input
              type="date"
              value={formData.due}
              onChange={(e) => setFormData({ ...formData, due: e.target.value })}
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[var(--accent)] hover:brightness-105 text-[var(--accent-ink)] font-bold text-sm px-4 py-2 rounded-lg shadow-sm transition-all"
            >
              {submitting ? 'Adding...' : 'Add Cheque'}
            </button>
          </div>
        </form>
      </div>

      {/* Cheques Table & Filter Tabs */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['All', 'In hand', 'Deposited', 'Cleared', 'Bounced'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  statusFilter === st
                    ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                    : 'bg-[var(--panel)] border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--soft)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 bg-green-700 hover:bg-green-800 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
              title="Download Cheques Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 bg-transparent border border-[var(--line)] hover:bg-[var(--soft)] text-[var(--ink)] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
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
                <th className="py-2.5 px-3">Received</th>
                <th className="py-2.5 px-3">Party</th>
                <th className="py-2.5 px-3">Cheque No</th>
                <th className="py-2.5 px-3">Bank</th>
                <th className="py-2.5 px-3 text-right num">Amount</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-2 text-center w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {filteredCheques.length > 0 ? (
                filteredCheques.map((c) => {
                  const st = c.status || 'In hand';
                  const isDueOver = st === 'In hand' && c.due && c.due < today;
                  const isDueToday = st === 'In hand' && c.due && c.due === today;
                  const isDueSoon = st === 'In hand' && c.due && c.due > today && c.due <= soonISO;

                  return (
                    <tr key={c.id} className="hover:bg-[var(--soft)]/60 transition-colors">
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[var(--muted)]">
                        {dshow(c.date)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink)]">
                        {c.party}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[var(--muted)]">
                        {c.no || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--ink)]">
                        {c.bank || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right num font-bold text-[var(--ink)]">
                        {f2(c.amount)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {isDueOver && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              <span>Overdue</span>
                            </span>
                          )}
                          {isDueToday && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              Due Today
                            </span>
                          )}
                          {isDueSoon && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                              Due Soon
                            </span>
                          )}
                          <span className="font-mono">{dshow(c.due) || '-'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={st}
                          onChange={(e) => handleStatusChange(c.id, e.target.value as ChequeStatus)}
                          className={`border rounded px-2 py-1 text-xs font-semibold focus:outline-none ${
                            st === 'Cleared'
                              ? 'bg-green-50 text-green-700 border-green-300 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800'
                              : st === 'Bounced'
                              ? 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                              : st === 'Deposited'
                              ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                              : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          <option value="In hand">In hand</option>
                          <option value="Deposited">Deposited</option>
                          <option value="Cleared">Cleared</option>
                          <option value="Bounced">Bounced</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEdit(c)}
                            className="p-1 text-[var(--focus)] hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded transition-colors"
                            title="Edit cheque"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(c.id)}
                            className={`p-1 rounded text-xs transition-colors ${
                              armedDeleteId === c.id
                                ? 'bg-red-600 text-white font-bold px-1.5'
                                : 'text-[var(--neg)] hover:bg-red-50 dark:hover:bg-red-950/30'
                            }`}
                            title="Delete cheque"
                          >
                            {armedDeleteId === c.id ? 'Sure?' : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[var(--muted)]">
                    {cheques.length ? 'No cheques match this status filter.' : 'No cheques recorded yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Cheque Modal */}
      {editingCheque && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h4 className="font-extrabold text-base text-[var(--ink)] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[var(--focus)]" />
                <span>Edit Cheque</span>
              </h4>
              <button
                onClick={() => setEditingCheque(null)}
                className="text-lg font-bold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                  Received Date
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
                  Party Name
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
                    Cheque No
                  </label>
                  <input
                    type="text"
                    value={editFormData.no}
                    onChange={(e) => setEditFormData({ ...editFormData, no: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    Bank
                  </label>
                  <input
                    type="text"
                    value={editFormData.bank}
                    onChange={(e) => setEditFormData({ ...editFormData, bank: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={editFormData.amount}
                    onChange={(e) => setEditFormData({ ...editFormData, amount: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={editFormData.due}
                    onChange={(e) => setEditFormData({ ...editFormData, due: e.target.value })}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-[var(--muted)] mb-1">
                  Status
                </label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as ChequeStatus })}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                >
                  <option value="In hand">In hand</option>
                  <option value="Deposited">Deposited</option>
                  <option value="Cleared">Cleared</option>
                  <option value="Bounced">Bounced</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setEditingCheque(null)}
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
