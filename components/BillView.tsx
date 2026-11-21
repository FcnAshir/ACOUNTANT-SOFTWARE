'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Copy, Trash2, Printer, Plus, FileText, Check } from 'lucide-react';
import { Bill, RateItem, BookType } from '@/lib/types';
import { BOOKS, RATE_LISTS, getPriceChoices } from '@/lib/rates';
import { f2, fmt, rs, dshow, todayISO, round2 } from '@/lib/format';

interface BillViewProps {
  bills: Bill[];
  rates: {
    pr: { items: RateItem[]; notes: string[] };
    std: { items: RateItem[]; notes: string[] };
  };
  parties: string[];
  onSaveBill: (billData: {
    party: string;
    book: 'tea' | 'malka' | 'soap';
    date: string;
    list: 'pr' | 'std';
    basis: string;
    lines: { pid: string; name: string; qty: number; rate: number }[];
    disc: number;
  }) => Promise<void>;
  onDeleteBill: (id: string) => Promise<void>;
  showToast: (msg: string) => void;
}

interface BillLine {
  pid: string;
  qty: number;
  rate: number;
}

export default function BillView({
  bills,
  rates,
  parties,
  onSaveBill,
  onDeleteBill,
  showToast,
}: BillViewProps) {
  const [party, setParty] = useState('');
  const [book, setBook] = useState<'tea' | 'malka' | 'soap'>('tea');
  const [date, setDate] = useState('');
  const [listKey, setListKey] = useState<'pr' | 'std'>('std');
  const [basis, setBasis] = useState('trade');
  const [disc, setDisc] = useState<number>(0);
  const [lines, setLines] = useState<BillLine[]>([
    { pid: '', qty: 1, rate: 0 },
  ]);
  const [saving, setSaving] = useState(false);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setDate(todayISO());
  }, []);

  // Available products for current rate list
  const currentProducts = useMemo(() => {
    return rates[listKey]?.items || [];
  }, [rates, listKey]);

  // Price choices for current list
  const priceOptions = useMemo(() => {
    return getPriceChoices(listKey);
  }, [listKey]);

  // Helper to compute line rate based on basis
  const getProductPrice = (pid: string, currentBasis: string): number => {
    const item = currentProducts.find((p) => p.id === pid);
    if (!item) return 0;
    const choice = priceOptions.find((c) => c[0] === currentBasis);
    if (!choice) return item.trade || 0;
    return round2(choice[2](item));
  };

  // When list changes, reset basis and line rates
  const handleListChange = (newList: 'pr' | 'std') => {
    setListKey(newList);
    setBasis('trade');
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        pid: '',
        rate: 0,
      }))
    );
  };

  // When basis changes, update rates for all selected lines
  const handleBasisChange = (newBasis: string) => {
    setBasis(newBasis);
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        rate: l.pid ? getProductPrice(l.pid, newBasis) : l.rate,
      }))
    );
  };

  // Line item handlers
  const handleAddLine = () => {
    setLines((prev) => [...prev, { pid: '', qty: 1, rate: 0 }]);
  };

  const handleProductChange = (index: number, pid: string) => {
    const calculatedRate = getProductPrice(pid, basis);
    setLines((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        pid,
        rate: calculatedRate,
      };
      return copy;
    });
  };

  const handleQtyChange = (index: number, qtyVal: string) => {
    const qty = parseFloat(qtyVal) || 0;
    setLines((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], qty };
      return copy;
    });
  };

  const handleRateChange = (index: number, rateVal: string) => {
    const rate = parseFloat(rateVal) || 0;
    setLines((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], rate };
      return copy;
    });
  };

  const handleRemoveLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  // Financial calculations
  const subtotal = useMemo(() => {
    return round2(lines.reduce((sum, l) => sum + l.qty * l.rate, 0));
  }, [lines]);

  const discountAmount = useMemo(() => {
    return round2((subtotal * (disc || 0)) / 100);
  }, [subtotal, disc]);

  const total = useMemo(() => {
    return round2(subtotal - discountAmount);
  }, [subtotal, discountAmount]);

  const handleSave = async () => {
    const cleanParty = party.trim();
    if (!cleanParty) {
      showToast('Please enter the customer / party name');
      return;
    }

    const validLines = lines.filter((l) => l.pid && l.qty > 0);
    if (validLines.length === 0) {
      showToast('Add at least one product with a quantity');
      return;
    }

    const payloadLines = validLines.map((l) => {
      const p = currentProducts.find((item) => item.id === l.pid);
      return {
        pid: l.pid,
        name: p?.name || 'Item',
        qty: l.qty,
        rate: l.rate,
      };
    });

    setSaving(true);
    try {
      await onSaveBill({
        party: cleanParty,
        book,
        date,
        list: listKey,
        basis,
        lines: payloadLines,
        disc,
      });

      showToast(`Bill saved and posted to ${BOOKS[book].title}`);
      // Reset form
      setParty('');
      setDisc(0);
      setLines([{ pid: '', qty: 1, rate: 0 }]);
    } catch {
      showToast('Failed to save bill');
    } finally {
      setSaving(false);
    }
  };

  const generateBillText = (b: Bill): string => {
    const out = [
      '========================================',
      '        M.A FIROZ & COMPANY            ',
      '      Official Sales Invoice / Bill     ',
      '========================================',
      `Bill #: ${b.no}           Date: ${dshow(b.date)}`,
      `Party : ${b.party}`,
      `Book  : ${BOOKS[b.book]?.title || b.book.toUpperCase()}`,
      '----------------------------------------',
      'Item Description        Qty    Rate    Amount',
      '----------------------------------------',
    ];

    b.lines.forEach((l) => {
      const name = l.name.padEnd(20).slice(0, 20);
      const qty = String(l.qty).padStart(4);
      const rate = f2(l.rate).padStart(8);
      const amt = f2(l.qty * l.rate).padStart(9);
      out.push(`${name} ${qty} ${rate} ${amt}`);
    });

    out.push('----------------------------------------');
    out.push(`Subtotal:                    Rs ${f2(b.subtotal)}`);
    if (b.disc > 0) {
      out.push(`Discount (${b.disc}%):             -Rs ${f2(b.subtotal - b.total)}`);
    }
    out.push(`NET TOTAL:                   Rs ${f2(b.total)}`);
    out.push('========================================');
    out.push('Thank you for your business!');
    return out.join('\n');
  };

  const copyBillText = (b: Bill) => {
    const text = generateBillText(b);
    navigator.clipboard.writeText(text);
    setCopiedId(b.id);
    showToast(`Bill #${b.no} invoice copied to clipboard`);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDelete = async (id: string) => {
    if (armedDeleteId === id) {
      try {
        await onDeleteBill(id);
        showToast('Bill removed from bills and ledger');
        setArmedDeleteId(null);
      } catch {
        showToast('Failed to delete bill');
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => {
        setArmedDeleteId((curr) => (curr === id ? null : curr));
      }, 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Cols: Bill Creation Form */}
        <div className="lg:col-span-2 bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center justify-between">
            <h3 className="font-bold text-sm uppercase tracking-wider text-[var(--ink)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent)]" />
              <span>New Credit Bill</span>
            </h3>
            <span className="text-xs text-[var(--muted)]">Auto-posts to selected ledger</span>
          </div>

          <div className="p-5 space-y-4">
            {/* Header Settings Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Party Name
                </label>
                <input
                  type="text"
                  list="bill-party-list"
                  required
                  placeholder="Type or select party"
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
                <datalist id="bill-party-list">
                  {parties.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Post to Ledger
                </label>
                <select
                  value={book}
                  onChange={(e) => setBook(e.target.value as 'tea' | 'malka' | 'soap')}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                >
                  <option value="tea">Tea Ledger</option>
                  <option value="malka">Malka Ledger</option>
                  <option value="soap">Soap Ledger</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Rate List
                </label>
                <select
                  value={listKey}
                  onChange={(e) => handleListChange(e.target.value as 'pr' | 'std')}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                >
                  <option value="std">Rate List Standard</option>
                  <option value="pr">Rate List PR</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Price Basis Used
                </label>
                <select
                  value={basis}
                  onChange={(e) => handleBasisChange(e.target.value)}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                >
                  {priceOptions.map(([optKey, label]) => (
                    <option key={optKey} value={optKey}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Discount %
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  placeholder="0"
                  value={disc || ''}
                  onChange={(e) => setDisc(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-sm font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-[var(--line)] rounded-lg overflow-x-auto mt-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px]">
                    <th className="py-2.5 px-3 min-w-[220px]">Product</th>
                    <th className="py-2.5 px-3 text-right num w-24">Qty</th>
                    <th className="py-2.5 px-3 text-right num w-28">Rate</th>
                    <th className="py-2.5 px-3 text-right num w-32">Amount</th>
                    <th className="py-2.5 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {lines.map((l, index) => {
                    const lineAmt = round2(l.qty * l.rate);
                    return (
                      <tr key={index} className="hover:bg-[var(--soft)]/50">
                        <td className="p-2">
                          <select
                            value={l.pid}
                            onChange={(e) => handleProductChange(index, e.target.value)}
                            className="w-full bg-[var(--panel)] border border-[var(--line)] rounded px-2.5 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                          >
                            <option value="">Select product...</option>
                            {currentProducts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} {p.g ? `(${p.g}g)` : ''} · Trade: {fmt(p.trade)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="1"
                            step="any"
                            inputMode="decimal"
                            value={l.qty}
                            onChange={(e) => handleQtyChange(index, e.target.value)}
                            className="w-full bg-[var(--panel)] border border-[var(--line)] rounded px-2 py-1.5 text-xs text-right font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            value={l.rate}
                            onChange={(e) => handleRateChange(index, e.target.value)}
                            className="w-full bg-[var(--panel)] border border-[var(--line)] rounded px-2 py-1.5 text-xs text-right font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                          />
                        </td>
                        <td className="p-2 text-right font-mono font-semibold text-xs text-[var(--ink)]">
                          {f2(lineAmt)}
                        </td>
                        <td className="p-2 text-center">
                          {lines.length > 1 && (
                            <button
                              onClick={() => handleRemoveLine(index)}
                              className="text-[var(--neg)] hover:bg-red-50 dark:hover:bg-red-950/30 p-1 rounded transition-colors"
                              title="Remove item"
                            >
                              &times;
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Actions and Totals */}
            <div className="pt-2 flex items-center justify-between gap-4 flex-wrap">
              <button
                type="button"
                onClick={handleAddLine}
                className="inline-flex items-center gap-1.5 border border-[var(--line)] hover:bg-[var(--soft)] px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--ink)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Add Product Line</span>
              </button>

              <div className="text-right space-y-1">
                <div className="text-xs text-[var(--muted)]">
                  Subtotal: <span className="font-mono font-medium text-[var(--ink)]">{f2(subtotal)}</span>
                </div>
                {disc > 0 && (
                  <div className="text-xs text-[var(--neg)]">
                    Discount ({disc}%): <span className="font-mono font-medium">-{f2(discountAmount)}</span>
                  </div>
                )}
                <div className="text-lg font-bold font-mono text-[var(--ink)] pt-1 border-t border-[var(--line)]">
                  Total: {rs(total)}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--line)]">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="w-full sm:w-auto bg-[var(--accent)] hover:brightness-105 text-[var(--accent-ink)] font-bold text-sm px-6 py-2.5 rounded-lg shadow-sm transition-all"
              >
                {saving ? 'Saving Bill & Posting...' : 'Save Bill & Post to Ledger'}
              </button>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Recent Bills History */}
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
              Recent Bills Raised ({bills.length})
            </h3>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Party</th>
                  <th className="py-2.5 px-3 text-right num">Total</th>
                  <th className="py-2.5 px-2 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {bills.length > 0 ? (
                  bills.slice(0, 20).map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--soft)]/60 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-[var(--ink)]">
                        #{b.no}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[var(--muted)] whitespace-nowrap">
                        {dshow(b.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[var(--ink)] truncate max-w-[130px]">
                          {b.party}
                        </div>
                        <div className="text-[10px] text-[var(--muted)] uppercase">
                          {BOOKS[b.book]?.title || b.book}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--ink)] whitespace-nowrap">
                        {f2(b.total)}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => copyBillText(b)}
                            className="p-1 text-[var(--muted)] hover:text-[var(--ink)] rounded"
                            title="Copy invoice text"
                          >
                            {copiedId === b.id ? (
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => setPreviewBill(b)}
                            className="p-1 text-[var(--muted)] hover:text-[var(--focus)] rounded"
                            title="Print / View bill"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(b.id)}
                            className={`p-1 rounded text-xs transition-colors ${
                              armedDeleteId === b.id
                                ? 'bg-red-600 text-white font-bold px-1.5'
                                : 'text-[var(--neg)] hover:bg-red-50 dark:hover:bg-red-950/30'
                            }`}
                            title="Delete bill"
                          >
                            {armedDeleteId === b.id ? 'Sure?' : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[var(--muted)]">
                      No bills raised yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bill Print / Modal Preview */}
      {previewBill && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <h4 className="font-extrabold text-lg text-[var(--ink)] font-display">
                  M.A FIROZ &amp; COMPANY
                </h4>
                <p className="text-xs text-[var(--muted)]">Sales Invoice · Bill #{previewBill.no}</p>
              </div>
              <button
                onClick={() => setPreviewBill(null)}
                className="text-lg font-bold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                &times;
              </button>
            </div>

            <pre className="font-mono text-xs bg-[var(--soft)] p-4 rounded-lg overflow-x-auto whitespace-pre leading-relaxed border border-[var(--line)]">
              {generateBillText(previewBill)}
            </pre>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => copyBillText(previewBill)}
                className="inline-flex items-center gap-1.5 bg-[var(--bg)] border border-[var(--line)] px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--ink)] hover:bg-[var(--soft)]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Receipt Text</span>
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
