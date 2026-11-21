'use client';

import React, { useState, useMemo } from 'react';
import { Download, Plus, Search, Trash2, Info } from 'lucide-react';
import { RateItem, RateListStore } from '@/lib/types';
import { RATE_LISTS } from '@/lib/rates';
import { f2, round2, todayISO } from '@/lib/format';

interface RatesViewProps {
  rates: {
    pr: RateListStore;
    std: RateListStore;
  };
  onSaveRates: (key: 'pr' | 'std', store: RateListStore) => Promise<void>;
  onExportCSV: (filename: string, rows: (string | number)[][]) => void;
  showToast: (msg: string) => void;
}

export default function RatesView({
  rates,
  onSaveRates,
  onExportCSV,
  showToast,
}: RatesViewProps) {
  const [activeKey, setActiveKey] = useState<'pr' | 'std'>('pr');
  const [searchQuery, setSearchQuery] = useState('');
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  const def = RATE_LISTS[activeKey];
  const currentStore = rates[activeKey] || { items: [], notes: [] };

  // Filter items by search
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return currentStore.items;
    const q = searchQuery.toLowerCase();
    return currentStore.items.filter((item) => item.name.toLowerCase().includes(q));
  }, [currentStore.items, searchQuery]);

  // Update cell handler
  const handleCellChange = async (
    id: string,
    field: 'name' | 'g' | 'retail' | 'trade' | 'offer' | 'extra',
    value: string
  ) => {
    const updatedItems = currentStore.items.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          [field]: field === 'name' ? value : parseFloat(value) || 0,
        };
      }
      return item;
    });

    try {
      await onSaveRates(activeKey, {
        items: updatedItems,
        notes: currentStore.notes,
      });
    } catch {
      showToast('Failed to save rate update');
    }
  };

  // Add new product row
  const handleAddProduct = async () => {
    const newItem: RateItem = {
      id: `prod-${Date.now()}`,
      name: '',
      g: 0,
      retail: 0,
      trade: 0,
      offer: 0,
      extra: 0,
    };

    const updatedItems = [...currentStore.items, newItem];
    try {
      await onSaveRates(activeKey, {
        items: updatedItems,
        notes: currentStore.notes,
      });
      showToast('New product added to list');
    } catch {
      showToast('Failed to add product');
    }
  };

  // Delete product row
  const handleDeleteProduct = async (id: string) => {
    if (armedDeleteId === id) {
      const updatedItems = currentStore.items.filter((item) => item.id !== id);
      try {
        await onSaveRates(activeKey, {
          items: updatedItems,
          notes: currentStore.notes,
        });
        showToast('Product deleted');
        setArmedDeleteId(null);
      } catch {
        showToast('Failed to delete product');
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => {
        setArmedDeleteId((curr) => (curr === id ? null : curr));
      }, 3000);
    }
  };

  // Export CSV
  const handleExport = () => {
    const headers = [
      '#',
      'Product Name',
      'Grams',
      'Retail Price',
      'Trade Price',
      'Trade Offer',
      ...(def.hasExtra ? ['Extra Offer'] : []),
      ...def.cols.map((c) => c[1]),
    ];

    const rows = currentStore.items.map((r, i) => {
      const c = def.calc(r);
      return [
        i + 1,
        r.name,
        r.g,
        r.retail,
        r.trade,
        r.offer,
        ...(def.hasExtra ? [r.extra || 0] : []),
        ...def.cols.map(([colKey]) => round2(c[colKey])),
      ];
    });

    onExportCSV(`rate-list-${activeKey}-${todayISO()}.csv`, [headers, ...rows]);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
        {/* Top Control Bar */}
        <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveKey('pr')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeKey === 'pr'
                  ? 'bg-[var(--brand)] text-[var(--brand-ink)] shadow-sm'
                  : 'bg-[var(--panel)] border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--soft)]'
              }`}
            >
              Rate List PR
            </button>
            <button
              onClick={() => setActiveKey('std')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeKey === 'std'
                  ? 'bg-[var(--brand)] text-[var(--brand-ink)] shadow-sm'
                  : 'bg-[var(--panel)] border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--soft)]'
              }`}
            >
              Rate List Standard
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="text"
                placeholder="Search product..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[var(--panel)] border border-[var(--line)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--focus)] w-48 sm:w-56"
              />
            </div>

            <button
              onClick={handleAddProduct}
              className="inline-flex items-center gap-1.5 bg-[var(--accent)] hover:brightness-105 text-[var(--accent-ink)] px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>

            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 bg-transparent border border-[var(--line)] hover:bg-[var(--soft)] text-[var(--ink)] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Subtitle / Formula Guide */}
        <div className="px-5 py-3 bg-[var(--soft)]/30 border-b border-[var(--line)] flex items-center gap-2 text-xs text-[var(--muted)]">
          <Info className="w-4 h-4 text-[var(--focus)] shrink-0" />
          <span>
            {def.sub}. Edit any white cell; shaded columns automatically calculate and persist to the database. ({currentStore.items.length} products total)
          </span>
        </div>

        {/* Editable Spreadsheet Table */}
        <div className="overflow-x-auto max-h-[70vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--soft)] shadow-sm">
              <tr className="border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px] tracking-wider">
                <th className="py-2.5 px-3 w-10 text-center">#</th>
                <th className="py-2.5 px-3 min-w-[240px]">Product</th>
                <th className="py-2.5 px-3 text-right num w-20">Grams</th>
                <th className="py-2.5 px-3 text-right num w-24">Retail</th>
                <th className="py-2.5 px-3 text-right num w-24">Trade</th>
                <th className="py-2.5 px-3 text-right num w-24">Trade Offer</th>
                {def.hasExtra && (
                  <th className="py-2.5 px-3 text-right num w-24">Extra Offer</th>
                )}
                {def.cols.map(([colKey, label]) => (
                  <th
                    key={colKey}
                    className="py-2.5 px-3 text-right num font-bold text-[var(--ink)] bg-[var(--t-blue)]/30 min-w-[110px]"
                  >
                    {label}
                  </th>
                ))}
                <th className="py-2.5 px-2 w-10 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {filteredItems.length > 0 ? (
                filteredItems.map((r, i) => {
                  const calc = def.calc(r);
                  return (
                    <tr key={r.id} className="hover:bg-[var(--soft)]/40 transition-colors">
                      <td className="py-2 px-3 text-center text-[var(--muted)] font-mono text-[11px]">
                        {i + 1}
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          defaultValue={r.name}
                          onBlur={(e) => handleCellChange(r.id, 'name', e.target.value)}
                          placeholder="Product description"
                          className="w-full bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs text-[var(--ink)] font-medium focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          defaultValue={r.g}
                          onBlur={(e) => handleCellChange(r.id, 'g', e.target.value)}
                          className="w-full text-right bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)] focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          defaultValue={r.retail}
                          onBlur={(e) => handleCellChange(r.id, 'retail', e.target.value)}
                          className="w-full text-right bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)] focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          defaultValue={r.trade}
                          onBlur={(e) => handleCellChange(r.id, 'trade', e.target.value)}
                          className="w-full text-right bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)] focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          defaultValue={r.offer || 0}
                          onBlur={(e) => handleCellChange(r.id, 'offer', e.target.value)}
                          className="w-full text-right bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)] focus:outline-none"
                        />
                      </td>
                      {def.hasExtra && (
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="any"
                            defaultValue={r.extra || 0}
                            onBlur={(e) => handleCellChange(r.id, 'extra', e.target.value)}
                            className="w-full text-right bg-transparent hover:bg-[var(--panel)] focus:bg-[var(--panel)] border border-transparent hover:border-[var(--line)] focus:border-[var(--focus)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)] focus:outline-none"
                          />
                        </td>
                      )}
                      {def.cols.map(([colKey]) => (
                        <td
                          key={colKey}
                          className="py-2 px-3 text-right font-mono font-semibold text-[var(--ink)] bg-[var(--t-blue)]/20 whitespace-nowrap"
                        >
                          {f2(calc[colKey])}
                        </td>
                      ))}
                      <td className="p-1.5 text-center">
                        <button
                          onClick={() => handleDeleteProduct(r.id)}
                          className={`p-1 rounded text-xs transition-colors ${
                            armedDeleteId === r.id
                              ? 'bg-red-600 text-white font-bold px-1.5'
                              : 'text-[var(--neg)] hover:bg-red-50 dark:hover:bg-red-950/30'
                          }`}
                          title="Delete product"
                        >
                          {armedDeleteId === r.id ? 'Sure?' : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={def.hasExtra ? 8 + def.cols.length : 7 + def.cols.length}
                    className="py-12 text-center text-xs text-[var(--muted)]"
                  >
                    {currentStore.items.length
                      ? 'No products match the search query.'
                      : 'This rate list is currently empty. Click "Add Product" above to create rows.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Notes Accordion */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
        <details className="group">
          <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-[var(--muted)] flex items-center justify-between list-none">
            <span>Rate List History &amp; Import Audit Notes ({currentStore.notes?.length || 0})</span>
            <span className="text-xs group-open:rotate-180 transition-transform">&#9662;</span>
          </summary>
          <ul className="mt-3 space-y-1.5 text-xs text-[var(--muted)] border-t border-[var(--line)] pt-3">
            {currentStore.notes && currentStore.notes.length > 0 ? (
              currentStore.notes.map((note, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[var(--focus)] font-bold">&bull;</span>
                  <span>{note}</span>
                </li>
              ))
            ) : (
              <li className="italic">No notes recorded yet.</li>
            )}
          </ul>
        </details>
      </div>
    </div>
  );
}
