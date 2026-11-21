import { DatabaseSchema } from './types';

export const getSeedData = (): DatabaseSchema => {
  return {
    rates: {
      std: {
        items: [
          { id: 'std-1', name: 'Tapal Danedar Poly Pack', g: 950, retail: 1650, trade: 1540, offer: 40, extra: 0 },
          { id: 'std-2', name: 'Tapal Danedar Poly Pack', g: 475, retail: 850, trade: 790, offer: 20, extra: 0 },
          { id: 'std-3', name: 'Tapal Danedar Poly Pack', g: 190, retail: 350, trade: 325, offer: 10, extra: 0 },
          { id: 'std-4', name: 'Tapal Danedar Poly Pack', g: 95, retail: 180, trade: 168, offer: 5, extra: 0 },
          { id: 'std-5', name: 'Vital Tea Danedar Family Pack', g: 900, retail: 1550, trade: 1445, offer: 35, extra: 0 },
          { id: 'std-6', name: 'Vital Tea Danedar Pack', g: 450, retail: 800, trade: 745, offer: 18, extra: 0 },
          { id: 'std-7', name: 'Supreme Tea Bag Pack', g: 250, retail: 480, trade: 445, offer: 12, extra: 0 },
          { id: 'std-8', name: 'Sufi Soap Care Beauty Bar', g: 140, retail: 140, trade: 128, offer: 4, extra: 0 },
          { id: 'std-9', name: 'Tibet Snow Luxury Soap', g: 125, retail: 110, trade: 98, offer: 3, extra: 0 },
        ],
        notes: [
          'Standard rate list for M.A Firoz & Company.',
          'Formulas: Net = Trade - Offer, Plus 2.5% = Net * 1.025, Plus 0.5% = Net + (Plus 2.5% * 0.005).',
        ],
      },
      pr: {
        items: [
          { id: 'pr-1', name: 'Malka Everyday Tea Danedar', g: 900, retail: 1500, trade: 1390, offer: 30, extra: 15 },
          { id: 'pr-2', name: 'Malka Everyday Tea Danedar', g: 450, retail: 780, trade: 720, offer: 16, extra: 8 },
          { id: 'pr-3', name: 'Malka Premium Leaf Tea', g: 400, retail: 700, trade: 650, offer: 15, extra: 5 },
          { id: 'pr-4', name: 'Special PR Blend A-Grade', g: 1000, retail: 1800, trade: 1670, offer: 45, extra: 20 },
          { id: 'pr-5', name: 'Special PR Blend Half Pack', g: 500, retail: 920, trade: 855, offer: 22, extra: 10 },
          { id: 'pr-6', name: 'Malka Dishwash Bar Special', g: 250, retail: 120, trade: 105, offer: 3, extra: 2 },
        ],
        notes: [
          'Rate List PR with promotional trade offers.',
          'Formulas: Net = Trade - Offer - Extra, Pur = Net * 0.945, Plus 0.5% = Net * 1.005, Plus 1% = Pur * 1.01, Plus 1.5% = Pur * 1.015.',
        ],
      },
    },
    // Zero fake/dummy data: User enters their real entries, bills, and cheques!
    entries: [],
    bills: [],
    cheques: [],
  };
};
