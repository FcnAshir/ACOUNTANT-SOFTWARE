import * as XLSX from 'xlsx';
import { Entry, Cheque, Bill, RateListStore, BookType } from './types';
import { BOOKS } from './rates';
import { todayISO, round2 } from './format';

export function exportSingleSheetExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const wb = XLSX.utils.book_new();
  const wsData = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Auto-width columns
  const colWidths = headers.map((h, i) => {
    let max = h.length;
    rows.forEach((r) => {
      const len = String(r[i] ?? '').length;
      if (len > max) max = len;
    });
    return { wch: Math.min(Math.max(max + 3, 10), 40) };
  });
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

export function exportCompleteBusinessWorkbook(data: {
  entries: Entry[];
  cheques: Cheque[];
  bills: Bill[];
  rates: { pr: RateListStore; std: RateListStore };
}) {
  const wb = XLSX.utils.book_new();

  // Books sheets
  const bookKeys: BookType[] = ['tea', 'malka', 'soap', 'dlcash', 'cash', 'expense'];
  bookKeys.forEach((bKey) => {
    const B = BOOKS[bKey];
    const bEntries = data.entries
      .filter((e) => e.book === bKey)
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ts || 0) - (b.ts || 0));

    let run = 0;
    const headers = ['Date', B.party, 'Reference', 'Narration', B.dr, B.cr || 'Credit', 'Balance'];
    const rows = bEntries.map((e) => {
      run = round2(run + (Number(e.debit) || 0) - (Number(e.credit) || 0));
      return [
        e.date,
        e.party,
        e.ref || '',
        e.narr || '',
        e.debit ? Number(e.debit) : 0,
        e.credit ? Number(e.credit) : 0,
        run,
      ];
    });

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, B.title.replace('Ledger', '').trim().slice(0, 31));
  });

  // Cheques sheet
  const chqHeaders = ['Received Date', 'Party', 'Cheque No', 'Bank', 'Amount', 'Due Date', 'Status'];
  const chqRows = data.cheques.map((c) => [
    c.date,
    c.party,
    c.no || '',
    c.bank || '',
    Number(c.amount) || 0,
    c.due || '',
    c.status || 'In hand',
  ]);
  const chqWs = XLSX.utils.aoa_to_sheet([chqHeaders, ...chqRows]);
  XLSX.utils.book_append_sheet(wb, chqWs, 'Cheques');

  // Bills sheet
  const billHeaders = ['Bill No', 'Date', 'Party', 'Ledger', 'Rate List', 'Basis', 'Subtotal', 'Discount %', 'Total Rs'];
  const billRows = data.bills.map((b) => [
    b.no,
    b.date,
    b.party,
    b.book.toUpperCase(),
    b.list.toUpperCase(),
    b.basis,
    Number(b.subtotal) || 0,
    Number(b.disc) || 0,
    Number(b.total) || 0,
  ]);
  const billWs = XLSX.utils.aoa_to_sheet([billHeaders, ...billRows]);
  XLSX.utils.book_append_sheet(wb, billWs, 'Bills');

  // Rates Std sheet
  const stdHeaders = ['Product Name', 'Grams', 'Retail Price', 'Trade Price', 'Trade Offer', 'Net Price'];
  const stdRows = data.rates.std.items.map((r) => [
    r.name,
    r.g,
    r.retail,
    r.trade,
    r.offer,
    r.trade - r.offer,
  ]);
  const stdWs = XLSX.utils.aoa_to_sheet([stdHeaders, ...stdRows]);
  XLSX.utils.book_append_sheet(wb, stdWs, 'Rate List Standard');

  // Rates PR sheet
  const prHeaders = ['Product Name', 'Grams', 'Retail Price', 'Trade Price', 'Trade Offer', 'Extra Offer', 'Net Price'];
  const prRows = data.rates.pr.items.map((r) => [
    r.name,
    r.g,
    r.retail,
    r.trade,
    r.offer,
    r.extra || 0,
    r.trade - r.offer - (r.extra || 0),
  ]);
  const prWs = XLSX.utils.aoa_to_sheet([prHeaders, ...prRows]);
  XLSX.utils.book_append_sheet(wb, prWs, 'Rate List PR');

  XLSX.writeFile(wb, `MA-FIROZ-ACCOUNTS-BOOK-${todayISO()}.xlsx`);
}
