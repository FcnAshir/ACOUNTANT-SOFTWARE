import { BookConfig, BookType, RateItem } from './types';

export const BOOKS: Record<BookType, BookConfig> = {
  tea: {
    key: 'tea',
    title: 'Tea Ledger',
    party: 'Party',
    dr: 'Billed (Dr)',
    cr: 'Received (Cr)',
    bal: 'Receivable',
    kind: 'party',
  },
  malka: {
    key: 'malka',
    title: 'Malka Ledger',
    party: 'Party',
    dr: 'Billed (Dr)',
    cr: 'Received (Cr)',
    bal: 'Receivable',
    kind: 'party',
  },
  soap: {
    key: 'soap',
    title: 'Soap Ledger',
    party: 'Party',
    dr: 'Billed (Dr)',
    cr: 'Received (Cr)',
    bal: 'Receivable',
    kind: 'party',
  },
  dlcash: {
    key: 'dlcash',
    title: 'DL Cash Detail',
    party: 'Name / head',
    dr: 'Cash in',
    cr: 'Cash out',
    bal: 'Cash balance',
    kind: 'cash',
  },
  cash: {
    key: 'cash',
    title: 'Cash Ledger',
    party: 'Name / head',
    dr: 'Cash in',
    cr: 'Cash out',
    bal: 'Cash balance',
    kind: 'cash',
  },
  expense: {
    key: 'expense',
    title: 'Daily Expenses',
    party: 'Expense head',
    dr: 'Amount',
    cr: null,
    bal: 'Total spent',
    kind: 'exp',
  },
};

export interface RateCalculations {
  [key: string]: number;
}

export interface RateListDefinition {
  label: string;
  sub: string;
  hasExtra: boolean;
  cols: [string, string][];
  calc: (r: RateItem) => RateCalculations;
}

export const RATE_LISTS: Record<'pr' | 'std', RateListDefinition> = {
  pr: {
    label: 'Rate List PR',
    sub: 'Net, purchase net and plus-% prices',
    hasExtra: true,
    cols: [
      ['net', 'T.O. less net price'],
      ['pur', 'Pur net price (net − 5.5%)'],
      ['p05', 'Plus 0.5%'],
      ['p1', 'Plus 1% (no adv tax)'],
      ['p15', 'Plus 1.5% (no adv tax)'],
    ],
    calc: (r: RateItem) => {
      const net = (r.trade || 0) - (r.offer || 0) - (r.extra || 0);
      const pur = net * (1 - 0.055);
      return {
        net,
        pur,
        p05: net * 1.005,
        p1: pur * 1.01,
        p15: pur * 1.015,
      };
    },
  },
  std: {
    label: 'Rate List Standard',
    sub: 'Net price, plus 2.5% and plus 0.5%',
    hasExtra: false,
    cols: [
      ['net', 'Net price'],
      ['p25', 'Plus 2.5%'],
      ['p05', 'Plus 0.5%'],
    ],
    calc: (r: RateItem) => {
      const net = (r.trade || 0) - (r.offer || 0);
      const p25 = net * 1.025;
      return {
        net,
        p25,
        p05: net + p25 * 0.005,
      };
    },
  },
};

export type PriceChoice = [string, string, (r: RateItem) => number];

export const getPriceChoices = (key: 'pr' | 'std'): PriceChoice[] => {
  const def = RATE_LISTS[key];
  const listCols: PriceChoice[] = def.cols.map(([colKey, label]) => [
    colKey,
    label,
    (r: RateItem) => def.calc(r)[colKey] || 0,
  ]);

  return [
    ['retail', 'Retail price', (r: RateItem) => r.retail || 0],
    ['trade', 'Trade price', (r: RateItem) => r.trade || 0],
    ...listCols,
  ];
};
