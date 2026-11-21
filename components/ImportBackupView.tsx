'use client';

import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, CheckCircle, AlertCircle, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { parseISO, parseNumber, round2, todayISO, dshow } from '@/lib/format';

interface ImportBackupViewProps {
  onRefreshAll: () => Promise<void>;
  onExportCSV: (filename: string, rows: (string | number)[][]) => void;
  showToast: (msg: string) => void;
}

type ImportType =
  | 'tea'
  | 'malka'
  | 'soap'
  | 'cash'
  | 'dlcash'
  | 'expense'
  | 'cheques'
  | 'rates_pr'
  | 'rates_std';

const IMPORT_CONFIGS: Record<
  ImportType,
  { label: string; kind: 'entry' | 'cheque' | 'rate'; book?: string; rateKey?: 'pr' | 'std' }
> = {
  tea: { label: 'Tea Ledger entries', kind: 'entry', book: 'tea' },
  malka: { label: 'Malka Ledger entries', kind: 'entry', book: 'malka' },
  soap: { label: 'Soap Ledger entries', kind: 'entry', book: 'soap' },
  cash: { label: 'Cash Ledger entries', kind: 'entry', book: 'cash' },
  dlcash: { label: 'DL Cash Detail entries', kind: 'entry', book: 'dlcash' },
  expense: { label: 'Daily Expenses', kind: 'entry', book: 'expense' },
  cheques: { label: 'Cheques in Hand', kind: 'cheque' },
  rates_pr: { label: 'Rate List PR', kind: 'rate', rateKey: 'pr' },
  rates_std: { label: 'Rate List Standard', kind: 'rate', rateKey: 'std' },
};

const FIELD_DEFS = {
  entry: [
    { key: 'date', label: 'Date', regex: /date|dt\b|tarikh/i },
    { key: 'party', label: 'Party / Head', regex: /party|customer|account|head|particular|name/i },
    { key: 'ref', label: 'Reference', regex: /ref|bill|voucher|vch|inv/i },
    { key: 'narr', label: 'Narration', regex: /narr|detail|remark|desc/i },
    { key: 'debit', label: 'Debit / Amount', regex: /debit|\bdr\b|billed|sale|amount|amt|cash in|\bin\b/i },
    { key: 'credit', label: 'Credit', regex: /credit|\bcr\b|receiv|recv|paid|cash out|\bout\b/i },
  ],
  cheque: [
    { key: 'date', label: 'Received Date', regex: /recei|recv|^date/i },
    { key: 'party', label: 'Party', regex: /party|customer|name|account/i },
    { key: 'no', label: 'Cheque No', regex: /chq|cheque|number|\bno\b/i },
    { key: 'bank', label: 'Bank', regex: /bank/i },
    { key: 'amount', label: 'Amount', regex: /amount|amt/i },
    { key: 'due', label: 'Due Date', regex: /due|post|cheque date|chq date/i },
    { key: 'status', label: 'Status', regex: /status/i },
  ],
  rate: [
    { key: 'name', label: 'Product Name', regex: /product|item|name|description/i },
    { key: 'g', label: 'Grams', regex: /gram|grame|\bgm\b|weight/i },
    { key: 'retail', label: 'Retail Price', regex: /retail|mrp/i },
    { key: 'trade', label: 'Trade Price', regex: /^\s*trade\s*(price)?\s*$/i },
    { key: 'offer', label: 'Trade Offer', regex: /^\s*(trade\s*)?offer\s*$/i },
    { key: 'extra', label: 'Extra Offer', regex: /extra/i },
  ],
};

const CSV_TEMPLATES: Record<string, (string | number)[][]> = {
  entry: [
    ['Date', 'Party', 'Reference', 'Narration', 'Debit', 'Credit'],
    ['01-Nov-2026', 'Al-Madina Traders', 'Bill 101', 'Opening dispatch', 25000, ''],
    ['05-Nov-2026', 'Al-Madina Traders', 'Chq 0042', 'Part recovery', '', 15000],
  ],
  cheque: [
    ['Received Date', 'Party', 'Cheque No', 'Bank', 'Amount', 'Due Date', 'Status'],
    ['01-Nov-2026', 'Al-Madina Traders', '004512', 'Meezan Bank', 50000, '15-Nov-2026', 'In hand'],
  ],
  rate: [
    ['Product Name', 'Grams', 'Retail Price', 'Trade Price', 'Trade Offer', 'Extra Offer'],
    ['Tapal Danedar Poly Pack', 950, 1650, 1540, 40, 0],
    ['Malka Everyday Tea Danedar', 900, 1500, 1390, 30, 15],
  ],
};

export default function ImportBackupView({
  onRefreshAll,
  onExportCSV,
  showToast,
}: ImportBackupViewProps) {
  const [importType, setImportType] = useState<ImportType>('tea');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetName, setSheetName] = useState<string>('');
  const [rawRows, setRawRows] = useState<unknown[][]>([]);
  const [headerIndex, setHeaderIndex] = useState<number>(0);
  const [columnMap, setColumnMap] = useState<Record<string, number | null>>({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [rateMode, setRateMode] = useState<'add' | 'replace'>('add');
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  // Backup restore state
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreSummary, setRestoreSummary] = useState<string | null>(null);

  const cfg = IMPORT_CONFIGS[importType];
  const fields = FIELD_DEFS[cfg.kind];

  // Helper to extract text from a cell
  const getCellText = (v: unknown): string => {
    if (v instanceof Date) return parseISO(v);
    return String(v ?? '').trim();
  };

  // Guess header row
  const guessHeader = (rows: unknown[][]): number => {
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const stringCount = (rows[i] || []).filter(
        (c) => typeof c === 'string' && c.trim().length > 0
      ).length;
      if (stringCount >= 3) return i;
    }
    return 0;
  };

  // Auto-map columns
  const autoMapColumns = (rows: unknown[][], hIdx: number, type: ImportType) => {
    const fList = FIELD_DEFS[IMPORT_CONFIGS[type].kind];
    const headerRow = (rows[hIdx] || []).map(getCellText);
    const newMap: Record<string, number | null> = {};
    const usedCols = new Set<number>();

    fList.forEach((f) => {
      const matchedIdx = headerRow.findIndex(
        (h, cIdx) => h && !usedCols.has(cIdx) && f.regex.test(h)
      );
      if (matchedIdx >= 0) {
        newMap[f.key] = matchedIdx;
        usedCols.add(matchedIdx);
      } else {
        newMap[f.key] = null;
      }
    });

    setColumnMap(newMap);
  };

  // When file is uploaded
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/\.(xlsx|xlsm|xls|csv|ods)$/i.test(file.name)) {
      showToast('Please select an Excel (.xlsx, .xls) or CSV file');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const firstSheet = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], {
        header: 1,
        raw: true,
        defval: '',
      });

      const guessedH = guessHeader(rows);
      setWorkbook(wb);
      setFileName(file.name);
      setSheetName(firstSheet);
      setRawRows(rows);
      setHeaderIndex(guessedH);
      setImportResult(null);
      autoMapColumns(rows, guessedH, importType);
      showToast(`Loaded ${file.name} (${rows.length} rows)`);
    } catch (err) {
      console.error(err);
      showToast('Failed to parse spreadsheet file');
    }
  };

  // When sheet changes in multi-sheet file
  const handleSheetChange = (newSheet: string) => {
    if (!workbook) return;
    setSheetName(newSheet);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[newSheet], {
      header: 1,
      raw: true,
      defval: '',
    });
    const guessedH = guessHeader(rows);
    setRawRows(rows);
    setHeaderIndex(guessedH);
    autoMapColumns(rows, guessedH, importType);
  };

  // Max columns count
  const columnCount = useMemo(() => {
    return Math.max(0, ...rawRows.slice(0, 50).map((r) => r.length));
  }, [rawRows]);

  // Build validated records from rawRows & columnMap
  const parsedRecords = useMemo(() => {
    if (rawRows.length === 0) return { ok: [], bad: [] };

    const okList: unknown[] = [];
    const badList: { line: number; reason: string; row: unknown[] }[] = [];

    for (let i = headerIndex + 1; i < rawRows.length; i++) {
      const r = rawRows[i];
      if (!r || r.every((c) => String(c ?? '').trim() === '')) continue;
      const line = i + 1;

      const getCol = (k: string) => {
        const cIdx = columnMap[k];
        return cIdx !== null && cIdx !== undefined ? r[cIdx] : '';
      };

      if (cfg.kind === 'entry') {
        const date = parseISO(getCol('date'));
        const party = getCellText(getCol('party'));
        let debit = round2(parseNumber(getCol('debit')));
        let credit = cfg.book === 'expense' ? 0 : round2(parseNumber(getCol('credit')));

        if (debit < 0) {
          credit += -debit;
          debit = 0;
        }
        if (credit < 0) {
          debit += -credit;
          credit = 0;
        }

        const reason = !date ? 'date' : !party ? 'party name' : debit <= 0 && credit <= 0 ? 'amount' : '';
        if (reason) {
          badList.push({ line, reason, row: r });
        } else {
          okList.push({
            book: cfg.book,
            date,
            party,
            ref: getCellText(getCol('ref')),
            narr: getCellText(getCol('narr')),
            debit,
            credit,
          });
        }
      } else if (cfg.kind === 'cheque') {
        const date = parseISO(getCol('date'));
        const party = getCellText(getCol('party'));
        const amount = round2(parseNumber(getCol('amount')));
        const rawStatus = getCellText(getCol('status')).toLowerCase();
        const status = /clear/.test(rawStatus)
          ? 'Cleared'
          : /deposit/.test(rawStatus)
          ? 'Deposited'
          : /bounce|return/.test(rawStatus)
          ? 'Bounced'
          : 'In hand';

        const reason = !date ? 'date' : !party ? 'party name' : amount <= 0 ? 'amount' : '';
        if (reason) {
          badList.push({ line, reason, row: r });
        } else {
          okList.push({
            date,
            party,
            no: getCellText(getCol('no')),
            bank: getCellText(getCol('bank')),
            amount,
            due: parseISO(getCol('due')),
            status,
          });
        }
      } else {
        // Rate item
        const name = getCellText(getCol('name')).replace(/\s+/g, ' ');
        const reason = !name ? 'product name' : '';
        if (reason) {
          badList.push({ line, reason, row: r });
        } else {
          okList.push({
            name,
            g: parseNumber(getCol('g')),
            retail: parseNumber(getCol('retail')),
            trade: parseNumber(getCol('trade')),
            offer: parseNumber(getCol('offer')),
            extra: parseNumber(getCol('extra')),
          });
        }
      }
    }

    return { ok: okList, bad: badList };
  }, [rawRows, headerIndex, columnMap, cfg]);

  // Execute import to server
  const handleRunImport = async () => {
    if (parsedRecords.ok.length === 0) {
      showToast('No valid rows to import');
      return;
    }

    setImporting(true);
    setImportResult(null);

    try {
      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: cfg.kind,
          type: cfg.rateKey,
          items: parsedRecords.ok,
          skipDuplicates,
          rateMode,
          fileName,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Import failed');
      }

      setImportResult(data.message);
      showToast(data.message);
      await onRefreshAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Import failed';
      showToast(msg);
      setImportResult(`Error: ${msg}`);
    } finally {
      setImporting(false);
    }
  };

  // Download backup JSON
  const handleDownloadBackup = () => {
    window.location.href = '/api/backup';
    showToast('Downloading backup archive...');
  };

  // Restore backup
  const handleRestoreSubmit = async (mode: 'merge' | 'replace') => {
    if (!restoreFile) {
      showToast('Please select a JSON backup file first');
      return;
    }

    setRestoring(true);
    setRestoreSummary(null);

    try {
      const text = await restoreFile.text();
      const json = JSON.parse(text);

      if (!json || !Array.isArray(json.entries)) {
        throw new Error('This file does not appear to be a valid accounts backup');
      }

      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...json,
          mode,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Restore failed');
      }

      setRestoreSummary(data.message);
      showToast(data.message);
      await onRefreshAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to restore backup';
      showToast(msg);
      setRestoreSummary(`Error: ${msg}`);
    } finally {
      setRestoring(false);
    }
  };

  const handleDownloadTemplate = () => {
    const tplKey = cfg.kind;
    const tplData = CSV_TEMPLATES[tplKey];
    onExportCSV(`template-${importType}.csv`, tplData);
    showToast('Example template downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Excel / CSV Importer Panel */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-bold text-sm uppercase tracking-wider text-[var(--ink)]">
              Import Previous Records from Excel / CSV
            </h3>
          </div>
          <button
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--focus)] font-semibold hover:underline"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Download CSV Template</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            Select the ledger or module you want to import into, choose your spreadsheet file (.xlsx, .xls, or .csv), verify the column mapping, and inspect the live preview below before importing.
          </p>

          {/* Form Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                Target Ledger / Data Type
              </label>
              <select
                value={importType}
                onChange={(e) => {
                  const val = e.target.value as ImportType;
                  setImportType(val);
                  if (rawRows.length > 0) {
                    autoMapColumns(rawRows, headerIndex, val);
                  }
                }}
                className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
              >
                {Object.entries(IMPORT_CONFIGS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                Select File (.xlsx, .xls, .csv)
              </label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="w-full text-xs text-[var(--ink)] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--soft)] file:text-[var(--ink)] hover:file:bg-[var(--line)] cursor-pointer"
              />
            </div>

            {workbook && workbook.SheetNames.length > 1 && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Workbook Sheet
                </label>
                <select
                  value={sheetName}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                >
                  {workbook.SheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {rawRows.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Header Row Number
                </label>
                <input
                  type="number"
                  min="1"
                  max={rawRows.length}
                  value={headerIndex + 1}
                  onChange={(e) => {
                    const idx = Math.max(0, parseInt(e.target.value, 10) - 1 || 0);
                    setHeaderIndex(idx);
                    autoMapColumns(rawRows, idx, importType);
                  }}
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3 py-2 text-xs font-mono text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                />
              </div>
            )}
          </div>

          {/* Column Mapping Section */}
          {rawRows.length > 0 && (
            <div className="pt-3 border-t border-[var(--line)] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                Match Spreadsheet Columns
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {fields.map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                      {f.label}
                    </label>
                    <select
                      value={columnMap[f.key] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        setColumnMap({ ...columnMap, [f.key]: val });
                      }}
                      className="w-full bg-[var(--bg)] border border-[var(--line)] rounded px-2 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--focus)]"
                    >
                      <option value="">(Skip column)</option>
                      {Array.from({ length: columnCount }, (_, cIdx) => {
                        const colName = getCellText(rawRows[headerIndex]?.[cIdx]) || `Col ${cIdx + 1}`;
                        return (
                          <option key={cIdx} value={cIdx}>
                            {XLSX.utils.encode_col(cIdx)}: {colName.slice(0, 24)}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Preview Table */}
          {rawRows.length > 0 && (
            <div className="pt-3 border-t border-[var(--line)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  Preview ({rawRows.length} total rows in sheet, {parsedRecords.ok.length} valid for import)
                </span>
                {parsedRecords.bad.length > 0 && (
                  <span className="text-[var(--neg)] font-medium">
                    {parsedRecords.bad.length} rows skipped (missing required fields)
                  </span>
                )}
              </div>

              <div className="border border-[var(--line)] rounded-lg overflow-x-auto max-h-72">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[var(--soft)] z-10 border-b border-[var(--line)]">
                    <tr className="text-[10px] uppercase font-semibold text-[var(--muted)]">
                      <th className="py-2 px-3 w-12 text-center">Row</th>
                      {Array.from({ length: columnCount }, (_, cIdx) => (
                        <th key={cIdx} className="py-2 px-3 whitespace-nowrap">
                          {XLSX.utils.encode_col(cIdx)}: {getCellText(rawRows[headerIndex]?.[cIdx])}
                        </th>
                      ))}
                      <th className="py-2 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {rawRows.slice(0, 30).map((r, i) => {
                      const line = i + 1;
                      const isHeader = i === headerIndex;
                      const isAboveHeader = i < headerIndex;
                      const badEntry = parsedRecords.bad.find((b) => b.line === line);

                      return (
                        <tr
                          key={i}
                          className={`${
                            isHeader
                              ? 'bg-[var(--accent)]/15 font-bold'
                              : isAboveHeader
                              ? 'opacity-40'
                              : 'hover:bg-[var(--soft)]/50'
                          }`}
                        >
                          <td className="py-1.5 px-3 text-center font-mono text-[11px] text-[var(--muted)]">
                            {line}
                          </td>
                          {Array.from({ length: columnCount }, (_, cIdx) => (
                            <td
                              key={cIdx}
                              className="py-1.5 px-3 max-w-[200px] truncate font-mono text-[11px]"
                            >
                              {getCellText(r[cIdx])}
                            </td>
                          ))}
                          <td className="py-1.5 px-3 text-center whitespace-nowrap">
                            {isHeader ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-ink)]">
                                Header
                              </span>
                            ) : isAboveHeader ? (
                              <span className="text-[10px] text-[var(--muted)]">Skip</span>
                            ) : badEntry ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300">
                                Missing {badEntry.reason}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300">
                                OK
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Options & Execute Import */}
              <div className="pt-3 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4 text-xs">
                  {cfg.kind === 'rate' ? (
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="rateMode"
                          checked={rateMode === 'add'}
                          onChange={() => setRateMode('add')}
                        />
                        <span>Add to current rate list</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="rateMode"
                          checked={rateMode === 'replace'}
                          onChange={() => setRateMode('replace')}
                        />
                        <span>Replace existing rate list</span>
                      </label>
                    </div>
                  ) : (
                    <label className="flex items-center gap-1.5 cursor-pointer font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                      />
                      <span>Skip duplicate entries (prevent double-counting)</span>
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  disabled={importing || parsedRecords.ok.length === 0}
                  onClick={handleRunImport}
                  className="bg-[var(--accent)] hover:brightness-105 text-[var(--accent-ink)] font-bold text-xs px-5 py-2.5 rounded-lg shadow-sm transition-all"
                >
                  {importing ? 'Importing...' : `Import ${parsedRecords.ok.length} Records`}
                </button>
              </div>

              {importResult && (
                <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line)] text-xs text-[var(--ink)] font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-[var(--pos)]" />
                  <span>{importResult}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Backup and Restore Panel */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50 flex items-center gap-2">
          <Download className="w-4 h-4 text-[var(--focus)]" />
          <h3 className="font-bold text-sm uppercase tracking-wider text-[var(--ink)]">
            Full System Backup &amp; Disaster Recovery
          </h3>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            All ledgers, bills, cheques, and rate lists are persisted on the server. You can download a complete backup at any time to keep offsite, or restore a previous backup archive.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Download Backup */}
            <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--soft)]/30 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                Create Backup Archive
              </h4>
              <p className="text-xs text-[var(--muted)]">
                Export all accounting transactions, bills, and rate lists into a single portable JSON file.
              </p>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 bg-[var(--brand)] hover:brightness-110 text-[var(--brand-ink)] text-xs font-bold px-4 py-2 rounded-lg shadow-sm transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Full Backup (JSON)</span>
              </button>
            </div>

            {/* Restore Backup */}
            <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--soft)]/30 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                Restore from Backup Archive
              </h4>
              <p className="text-xs text-[var(--muted)]">
                Upload a JSON backup file to restore records. Choose whether to merge with existing data or completely replace it.
              </p>

              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[var(--ink)] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--soft)] file:text-[var(--ink)] hover:file:bg-[var(--line)] cursor-pointer"
              />

              {restoreFile && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => handleRestoreSubmit('merge')}
                    className="inline-flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm"
                  >
                    {restoring ? <RefreshCw className="w-3 h-3 animate-spin" /> : null}
                    <span>Restore &amp; Merge</span>
                  </button>

                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => {
                      if (confirm('Are you sure you want to replace all current database records with this backup?')) {
                        handleRestoreSubmit('replace');
                      }
                    }}
                    className="text-xs font-semibold text-[var(--neg)] hover:underline px-2 py-1"
                  >
                    Clean Replace All
                  </button>
                </div>
              )}

              {restoreSummary && (
                <div className="text-xs font-medium text-[var(--pos)] mt-2">
                  {restoreSummary}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
