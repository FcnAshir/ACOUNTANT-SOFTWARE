export type BookType = 'tea' | 'malka' | 'soap' | 'dlcash' | 'cash' | 'expense';

export type BookKind = 'party' | 'cash' | 'exp';

export interface BookConfig {
  key: BookType;
  title: string;
  party: string;
  dr: string;
  cr: string | null;
  bal: string;
  kind: BookKind;
}

export interface Entry {
  id: string;
  book: BookType;
  date: string; // YYYY-MM-DD
  party: string;
  ref?: string;
  narr?: string;
  debit: number;
  credit: number;
  billNo?: number;
  ts: number;
}

export type ChequeStatus = 'In hand' | 'Deposited' | 'Cleared' | 'Bounced';

export interface Cheque {
  id: string;
  date: string; // Received date YYYY-MM-DD
  party: string;
  no?: string;
  bank?: string;
  amount: number;
  due?: string; // Due / clearance date YYYY-MM-DD
  status: ChequeStatus;
  ts: number;
}

export interface BillLineItem {
  pid: string;
  name: string;
  qty: number;
  rate: number;
}

export interface Bill {
  id: string;
  no: number;
  date: string;
  party: string;
  book: 'tea' | 'malka' | 'soap';
  list: 'pr' | 'std';
  basis: string;
  lines: BillLineItem[];
  subtotal: number;
  disc: number;
  total: number;
  ts: number;
}

export interface RateItem {
  id: string;
  name: string;
  g: number;
  retail: number;
  trade: number;
  offer: number;
  extra?: number;
}

export interface RateListStore {
  items: RateItem[];
  notes: string[];
}

export interface DatabaseSchema {
  entries: Entry[];
  bills: Bill[];
  cheques: Cheque[];
  rates: {
    pr: RateListStore;
    std: RateListStore;
  };
}

export interface BookStat {
  dr: number;
  cr: number;
  bal: number;
  count: number;
}

export interface MonthlyFlowRow {
  month: string; // YYYY-MM
  label: string; // e.g. "Nov 26"
  open: number;
  dr: number;
  cr: number;
  close: number;
}
