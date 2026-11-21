'use client';

import React from 'react';
import { MonthlyFlowRow } from '@/lib/types';
import { f2, rs, compactNumber } from '@/lib/format';

interface FlowViewProps {
  title: string;
  flowData: MonthlyFlowRow[];
  totalDr: number;
  totalCr: number;
  balance: number;
  count: number;
}

export default function FlowView({
  title,
  flowData,
  totalDr,
  totalCr,
  balance,
  count,
}: FlowViewProps) {
  // Chart dimensions & calculations
  const W = 900;
  const H = 260;
  const padding = { l: 60, r: 20, t: 20, b: 40 };

  const recentRows = flowData.slice(-12);
  const maxVal = Math.max(1, ...recentRows.map((r) => Math.max(r.dr, r.cr)));

  // Nice step calculation
  const rawStep = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
  const stepChoice = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((v) => v >= rawStep) || rawStep;
  const chartMax = stepChoice * 4;

  const innerW = W - padding.l - padding.r;
  const innerH = H - padding.t - padding.b;
  const groupW = recentRows.length > 0 ? innerW / recentRows.length : 1;
  const barW = Math.min(26, groupW * 0.35);

  const getY = (v: number) => padding.t + innerH - (Math.min(v, chartMax) / (chartMax || 1)) * innerH;

  const recoveryPct = totalDr > 0 ? Math.round((totalCr / totalDr) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Total Billed
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {rs(totalDr)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {count} ledger entries
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Total Received
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
            {rs(totalCr)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {recoveryPct}% of billed recovered
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Outstanding
          </div>
          <div
            className={`font-mono text-2xl font-bold mt-1 ${
              balance > 0 ? 'text-[var(--neg)]' : 'text-[var(--pos)]'
            }`}
          >
            {rs(balance)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Current closing receivable
          </div>
        </div>
      </div>

      {/* SVG Dual-Bar Chart */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--line)]">
          <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--ink)]">
            Billed vs Received by Month
          </h3>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-sm bg-[var(--brand)] dark:bg-[var(--accent)]" />
              <span>Billed</span>
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-sm bg-[var(--pos)]" />
              <span>Received</span>
            </span>
          </div>
        </div>

        {recentRows.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full min-w-[600px] h-64 text-xs font-mono"
            >
              {/* Gridlines & Y-Axis Labels */}
              {[0, 1, 2, 3, 4].map((stepIdx) => {
                const val = (chartMax * stepIdx) / 4;
                const yPos = getY(val);
                return (
                  <g key={stepIdx}>
                    <line
                      x1={padding.l}
                      x2={W - padding.r}
                      y1={yPos}
                      y2={yPos}
                      stroke="var(--line)"
                      strokeWidth="1"
                      strokeDasharray={stepIdx === 0 ? undefined : '3,3'}
                    />
                    <text
                      x={padding.l - 8}
                      y={yPos + 4}
                      textAnchor="end"
                      fill="var(--muted)"
                      fontSize="10"
                    >
                      {compactNumber(val)}
                    </text>
                  </g>
                );
              })}

              {/* Monthly Dual Bars */}
              {recentRows.map((r, i) => {
                const centerX = padding.l + groupW * i + groupW / 2;
                const drHeight = Math.max(0, padding.t + innerH - getY(r.dr));
                const crHeight = Math.max(0, padding.t + innerH - getY(r.cr));

                return (
                  <g key={r.month} className="group">
                    {/* Billed bar */}
                    <rect
                      x={centerX - barW - 1}
                      y={getY(r.dr)}
                      width={barW}
                      height={drHeight}
                      rx="3"
                      className="fill-[var(--brand)] dark:fill-[var(--accent)] transition-all hover:opacity-80"
                    >
                      <title>{`${r.label} Billed: Rs ${f2(r.dr)}`}</title>
                    </rect>

                    {/* Received bar */}
                    <rect
                      x={centerX + 1}
                      y={getY(r.cr)}
                      width={barW}
                      height={crHeight}
                      rx="3"
                      className="fill-[var(--pos)] transition-all hover:opacity-80"
                    >
                      <title>{`${r.label} Received: Rs ${f2(r.cr)}`}</title>
                    </rect>

                    {/* Month Label */}
                    <text
                      x={centerX}
                      y={H - 12}
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontSize="11"
                      fontWeight="bold"
                    >
                      {r.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <div className="py-16 text-center text-xs text-[var(--muted)]">
            Chart data will appear here once ledger entries are recorded.
          </div>
        )}
      </div>

      {/* Monthly Summary Breakdown Table */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50">
          <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
            {title} Month-by-Month Statement
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px] tracking-wider">
                <th className="py-2.5 px-4">Month</th>
                <th className="py-2.5 px-4 text-right num">Opening</th>
                <th className="py-2.5 px-4 text-right num">Billed (Dr)</th>
                <th className="py-2.5 px-4 text-right num">Received (Cr)</th>
                <th className="py-2.5 px-4 text-right num">Closing Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {flowData.length > 0 ? (
                [...flowData].reverse().map((r) => (
                  <tr key={r.month} className="hover:bg-[var(--soft)]/60 transition-colors">
                    <td className="py-2.5 px-4 font-bold text-[var(--ink)]">
                      {r.label}
                    </td>
                    <td className="py-2.5 px-4 text-right num font-mono text-[var(--muted)]">
                      {f2(r.open)}
                    </td>
                    <td className="py-2.5 px-4 text-right num font-mono font-medium text-[var(--ink)]">
                      {f2(r.dr)}
                    </td>
                    <td className="py-2.5 px-4 text-right num font-mono font-medium text-[var(--pos)]">
                      {f2(r.cr)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right num font-mono font-bold ${
                        r.close > 0 ? 'text-[var(--neg)]' : 'text-[var(--pos)]'
                      }`}
                    >
                      {f2(r.close)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                    No monthly flow data yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
