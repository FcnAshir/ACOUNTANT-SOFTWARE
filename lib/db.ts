import fs from 'fs';
import path from 'path';
import { DatabaseSchema, Entry, Bill, Cheque, RateListStore, BookType } from './types';
import { getSeedData } from './seed';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'accounts.json');

let cachedDb: DatabaseSchema | null = null;
let lastMtime: number = 0;
let writeQueue: Promise<void> = Promise.resolve();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function getDatabase(): Promise<DatabaseSchema> {
  ensureDataDir();

  if (!fs.existsSync(DB_FILE)) {
    const seed = getSeedData();
    await saveDatabaseDirect(seed);
    cachedDb = seed;
    lastMtime = fs.statSync(DB_FILE).mtimeMs;
    return cachedDb;
  }

  try {
    const stat = fs.statSync(DB_FILE);
    if (!cachedDb || stat.mtimeMs > lastMtime) {
      const content = await fs.promises.readFile(DB_FILE, 'utf-8');
      cachedDb = JSON.parse(content);
      lastMtime = stat.mtimeMs;
    }

    if (!cachedDb?.entries) cachedDb!.entries = [];
    if (!cachedDb?.bills) cachedDb!.bills = [];
    if (!cachedDb?.cheques) cachedDb!.cheques = [];
    if (!cachedDb?.rates) cachedDb!.rates = { pr: { items: [], notes: [] }, std: { items: [], notes: [] } };

    return cachedDb!;
  } catch (error) {
    console.error('Error reading database file, using clean fallback seed:', error);
    const seed = getSeedData();
    cachedDb = seed;
    return cachedDb;
  }
}

async function saveDatabaseDirect(db: DatabaseSchema): Promise<void> {
  ensureDataDir();
  const json = JSON.stringify(db, null, 2);
  await fs.promises.writeFile(DB_FILE, json, 'utf-8');
  if (fs.existsSync(DB_FILE)) {
    lastMtime = fs.statSync(DB_FILE).mtimeMs;
  }
}

export function persistDatabase(db: DatabaseSchema): Promise<void> {
  cachedDb = db;
  writeQueue = writeQueue.then(async () => {
    try {
      await saveDatabaseDirect(db);
    } catch (err) {
      console.error('Failed to persist database to disk:', err);
    }
  });
  return writeQueue;
}

// ----------------- Ledger Entries Operations -----------------

export async function getEntries(filter?: {
  book?: BookType;
  party?: string;
  q?: string;
}): Promise<Entry[]> {
  const db = await getDatabase();
  let list = db.entries;

  if (filter?.book) {
    list = list.filter((e) => e.book === filter.book);
  }

  if (filter?.party) {
    const p = filter.party.toLowerCase();
    list = list.filter((e) => e.party.toLowerCase() === p);
  }

  if (filter?.q) {
    const q = filter.q.toLowerCase();
    list = list.filter(
      (e) =>
        e.party.toLowerCase().includes(q) ||
        (e.narr && e.narr.toLowerCase().includes(q)) ||
        (e.ref && e.ref.toLowerCase().includes(q))
    );
  }

  return [...list].sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ts || 0) - (b.ts || 0));
}

export async function addEntry(data: Omit<Entry, 'id' | 'ts'> & { id?: string }): Promise<Entry> {
  const db = await getDatabase();
  const newEntry: Entry = {
    ...data,
    id: data.id || `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
  };

  db.entries.push(newEntry);
  await persistDatabase(db);
  return newEntry;
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<Entry | null> {
  const db = await getDatabase();
  const idx = db.entries.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  db.entries[idx] = {
    ...db.entries[idx],
    ...patch,
  };
  await persistDatabase(db);
  return db.entries[idx];
}

export async function deleteEntry(id: string): Promise<boolean> {
  const db = await getDatabase();
  const initialLen = db.entries.length;
  db.entries = db.entries.filter((e) => e.id !== id);
  if (db.entries.length !== initialLen) {
    await persistDatabase(db);
    return true;
  }
  return false;
}

// ----------------- Bills Operations -----------------

export async function getBills(): Promise<Bill[]> {
  const db = await getDatabase();
  return [...db.bills].sort((a, b) => (b.no || 0) - (a.no || 0) || b.ts - a.ts);
}

export async function createBill(data: Omit<Bill, 'id' | 'no' | 'ts'> & { no?: number }): Promise<{ bill: Bill; entry: Entry }> {
  const db = await getDatabase();
  const nextNo = data.no || Math.max(0, ...db.bills.map((b) => b.no || 0)) + 1;
  const billId = `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const newBill: Bill = {
    ...data,
    id: billId,
    no: nextNo,
    ts: Date.now(),
  };

  // Automatically post to ledger as debit
  const entryId = `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newEntry: Entry = {
    id: entryId,
    book: data.book,
    date: data.date,
    party: data.party,
    ref: `Bill #${nextNo}`,
    narr: `${data.lines.length} item${data.lines.length === 1 ? '' : 's'}`,
    debit: data.total,
    credit: 0,
    billNo: nextNo,
    ts: Date.now(),
  };

  db.bills.push(newBill);
  db.entries.push(newEntry);
  await persistDatabase(db);

  return { bill: newBill, entry: newEntry };
}

export async function deleteBill(id: string): Promise<boolean> {
  const db = await getDatabase();
  const bill = db.bills.find((b) => b.id === id);
  if (!bill) return false;

  db.bills = db.bills.filter((b) => b.id !== id);
  if (bill.no) {
    db.entries = db.entries.filter((e) => !(e.billNo === bill.no && e.book === bill.book));
  }
  await persistDatabase(db);
  return true;
}

// ----------------- Cheques Operations -----------------

export async function getCheques(): Promise<Cheque[]> {
  const db = await getDatabase();
  return [...db.cheques].sort(
    (a, b) =>
      (a.due || '9999').localeCompare(b.due || '9999') ||
      (a.date || '').localeCompare(b.date || '') ||
      b.ts - a.ts
  );
}

export async function addCheque(data: Omit<Cheque, 'id' | 'ts'> & { id?: string }): Promise<Cheque> {
  const db = await getDatabase();
  const newCheque: Cheque = {
    ...data,
    id: data.id || `chq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
  };

  db.cheques.push(newCheque);
  await persistDatabase(db);
  return newCheque;
}

export async function updateCheque(id: string, patch: Partial<Cheque>): Promise<Cheque | null> {
  const db = await getDatabase();
  const idx = db.cheques.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  db.cheques[idx] = {
    ...db.cheques[idx],
    ...patch,
  };
  await persistDatabase(db);
  return db.cheques[idx];
}

export async function deleteCheque(id: string): Promise<boolean> {
  const db = await getDatabase();
  const initialLen = db.cheques.length;
  db.cheques = db.cheques.filter((c) => c.id !== id);
  if (db.cheques.length !== initialLen) {
    await persistDatabase(db);
    return true;
  }
  return false;
}

// ----------------- Rate Lists Operations -----------------

export async function getRates(): Promise<DatabaseSchema['rates']> {
  const db = await getDatabase();
  return db.rates;
}

export async function saveRateList(key: 'pr' | 'std', store: RateListStore): Promise<RateListStore> {
  const db = await getDatabase();
  db.rates[key] = {
    items: store.items || [],
    notes: store.notes || [],
  };
  await persistDatabase(db);
  return db.rates[key];
}

// ----------------- Bulk Import & Restore -----------------

export async function bulkInsertEntries(items: Entry[], skipDuplicates = true): Promise<{ added: number; skipped: number }> {
  const db = await getDatabase();
  const sigSet = new Set(
    db.entries.map(
      (e) => `${e.book}|${e.date}|${(e.party || '').trim().toLowerCase()}|${e.ref || ''}|${e.debit}|${e.credit}`
    )
  );

  let added = 0;
  let skipped = 0;

  for (const item of items) {
    const sig = `${item.book}|${item.date}|${(item.party || '').trim().toLowerCase()}|${item.ref || ''}|${item.debit}|${item.credit}`;
    if (skipDuplicates && sigSet.has(sig)) {
      skipped++;
      continue;
    }

    db.entries.push({
      ...item,
      id: item.id || `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ts: item.ts || Date.now(),
    });
    sigSet.add(sig);
    added++;
  }

  if (added > 0) {
    await persistDatabase(db);
  }

  return { added, skipped };
}

export async function bulkInsertCheques(items: Cheque[], skipDuplicates = true): Promise<{ added: number; skipped: number }> {
  const db = await getDatabase();
  const sigSet = new Set(
    db.cheques.map(
      (c) => `${c.date}|${(c.party || '').trim().toLowerCase()}|${c.no || ''}|${c.amount}`
    )
  );

  let added = 0;
  let skipped = 0;

  for (const item of items) {
    const sig = `${item.date}|${(item.party || '').trim().toLowerCase()}|${item.no || ''}|${item.amount}`;
    if (skipDuplicates && sigSet.has(sig)) {
      skipped++;
      continue;
    }

    db.cheques.push({
      ...item,
      id: item.id || `chq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ts: item.ts || Date.now(),
    });
    sigSet.add(sig);
    added++;
  }

  if (added > 0) {
    await persistDatabase(db);
  }

  return { added, skipped };
}

export async function replaceAllData(newData: DatabaseSchema): Promise<void> {
  await persistDatabase(newData);
}

export async function clearAllTransactions(): Promise<void> {
  const db = await getDatabase();
  db.entries = [];
  db.bills = [];
  db.cheques = [];
  await persistDatabase(db);
}
