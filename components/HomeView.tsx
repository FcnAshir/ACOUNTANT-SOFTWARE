'use client';

import React, { useState, useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { rs, dshow, todayISO, pad, MON } from '@/lib/format';

interface HomeViewProps {
  onNavigate: (view: string) => void;
  stats: {
    books?: Record<string, { dr: number; cr: number; bal: number; count: number }>;
    cheques?: Record<string, { count: number; amount: number }>;
    receivable?: number;
    cashInHand?: number;
    chequesInHand?: number;
    expenseThisMonth?: number;
    totalExpense?: number;
  } | null;
  loading: boolean;
}

export default function HomeView({ onNavigate, stats, loading }: HomeViewProps) {
  const [clock, setClock] = useState({ dateStr: '', timeStr: '' });

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      const day = d.getDate();
      const month = MON[d.getMonth()];
      const year = String(d.getFullYear()).slice(2);
      const hours = d.getHours() % 12 || 12;
      const ampm = d.getHours() < 12 ? 'AM' : 'PM';
      setClock({
        dateStr: `${day}-${month}-${year}`,
        timeStr: `${hours}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${ampm}`,
      });
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const tBal = stats?.books?.tea?.bal ?? 0;
  const mBal = stats?.books?.malka?.bal ?? 0;
  const sBal = stats?.books?.soap?.bal ?? 0;
  const cBal = stats?.books?.cash?.bal ?? 0;
  const dBal = stats?.books?.dlcash?.bal ?? 0;
  const eBal = stats?.books?.expense?.dr ?? 0;

  const totalRecv = stats?.receivable ?? (tBal + mBal + sBal);
  const totalCash = stats?.cashInHand ?? (cBal + dBal);
  const chqInHand = stats?.cheques?.['In hand'] ?? { count: 0, amount: 0 };
  const expMonth = stats?.expenseThisMonth ?? 0;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-[var(--t-green)] border border-[var(--line)] rounded-xl p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[var(--ink)] font-display">
            M.A <span className="text-[#8A6500] dark:text-[var(--accent)]">FIROZ</span> &amp; COMPANY
          </h1>
          <p className="text-xs sm:text-sm font-medium opacity-80 mt-1">
            Official Distribution &amp; Accounts Management Desk
          </p>
        </div>

        <div className="font-mono text-right text-xs sm:text-sm font-semibold tracking-wide bg-black/10 dark:bg-black/30 px-4 py-2 rounded-lg">
          <div>{clock.dateStr || '--'}</div>
          <div className="text-[var(--ink)] text-sm sm:text-base font-bold mt-0.5">{clock.timeStr || '--:--:--'}</div>
        </div>
      </div>

      {/* Top 4 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm hover:border-[var(--focus)] transition-all">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Receivable (Tea, Malka, Soap)
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {loading ? '...' : rs(totalRecv)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {(stats?.books?.tea?.count || 0) + (stats?.books?.malka?.count || 0) + (stats?.books?.soap?.count || 0)} ledger entries
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm hover:border-[var(--focus)] transition-all">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Cash Balance
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
            {loading ? '...' : rs(totalCash)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Cash ledger + DL cash
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm hover:border-[var(--focus)] transition-all">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Cheques in Hand
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {loading ? '...' : rs(chqInHand.amount)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {chqInHand.count} cheque{chqInHand.count === 1 ? '' : 's'} awaiting deposit
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm hover:border-[var(--focus)] transition-all">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Expenses This Month
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--neg)]">
            {loading ? '...' : rs(expMonth)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Total all-time {rs(eBal)}
          </div>
        </div>
      </div>

      {/* Module Groups */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Column 1: Bills and ledgers */}
        <div className="space-y-3">
          <h2 className="text-xs uppercase font-bold tracking-wider text-[var(--muted)]">
            Bills and Ledgers
          </h2>

          <button
            onClick={() => onNavigate('bill')}
            data-c="green"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Credit Bill
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                Make a bill from the rate list
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('tea')}
            data-c="salmon"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Tea Ledger
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(tBal)} receivable
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('malka')}
            data-c="pale"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Malka Ledger
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(mBal)} receivable
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('soap')}
            data-c="amber"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Soap Ledger
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(sBal)} receivable
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('dlcash')}
            data-c="salmon"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                DL Cash Detail
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(dBal)} in hand
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('cash')}
            data-c="pale"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Cash Ledger
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(cBal)} in hand
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('expense')}
            data-c="amber"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Daily Expenses
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {rs(eBal)} total
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>
        </div>

        {/* Column 2: Flow and reference */}
        <div className="space-y-3">
          <h2 className="text-xs uppercase font-bold tracking-wider text-[var(--muted)]">
            Flow and Reference
          </h2>

          <button
            onClick={() => onNavigate('teaflow')}
            data-c="salmon"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Tea Flow
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                Month by month recovery &amp; billing
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('malkaflow')}
            data-c="pale"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Malka Flow
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                Month by month recovery &amp; billing
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('cheques')}
            data-c="grey"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Chq in Hand
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                {chqInHand.count} in hand, {rs(chqInHand.amount)}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('rates')}
            data-c="salmon"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Rate List
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                Edit prices, grams, trade offers &amp; net formulas
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>
        </div>

        {/* Column 3: Reports and data */}
        <div className="space-y-3">
          <h2 className="text-xs uppercase font-bold tracking-wider text-[var(--muted)]">
            Reports and Data
          </h2>

          <button
            onClick={() => onNavigate('summary')}
            data-c="blue"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Summary
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                All books, top debtors &amp; expense heads on one page
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigate('import')}
            data-c="grey"
            className="w-full text-left p-3.5 rounded-xl border border-[var(--line)] shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div>
              <div className="font-bold text-sm tracking-wide uppercase font-display text-[var(--ink)]">
                Import and Backup
              </div>
              <div className="text-xs text-[var(--ink)] opacity-75 mt-0.5">
                Excel / CSV file migration, full JSON backup &amp; restore
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>
        </div>
      </div>
    </div>
  );
}
