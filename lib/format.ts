export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const pad = (n: number | string): string => String(n).padStart(2, '0');

export const round2 = (n: number | string | null | undefined): number => {
  const num = Number(n) || 0;
  return Math.round(num * 100) / 100;
};

export const fmt = (n: number | string | null | undefined, maxDigits = 2): string => {
  const num = Number(n) || 0;
  return num.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
};

export const f2 = (n: number | string | null | undefined): string => {
  const num = Number(n) || 0;
  return num.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const rs = (n: number | string | null | undefined): string => {
  return `Rs ${fmt(n, 0)}`;
};

export const rs2 = (n: number | string | null | undefined): string => {
  return `Rs ${f2(n)}`;
};

export const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const dshow = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length < 3) return iso;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  const monthStr = MON[monthIdx] || m;
  return `${Number(d)}-${monthStr}-${y.slice(2)}`;
};

export const mshow = (key: string | null | undefined): string => {
  if (!key) return '';
  const parts = key.split('-');
  if (parts.length < 2) return key;
  const [y, m] = parts;
  const monthIdx = Number(m) - 1;
  const monthStr = MON[monthIdx] || m;
  return `${monthStr} ${y.slice(2)}`;
};

export const compactNumber = (n: number): string => {
  if (n >= 1e7) return (n / 1e7).toFixed(1) + 'Cr';
  if (n >= 1e5) return (n / 1e5).toFixed(1) + 'L';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'k';
  return String(Math.round(n));
};

export const parseNumber = (v: unknown): number => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const raw = String(v ?? '').trim();
  if (!raw) return 0;
  const n = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
  if (isNaN(n)) return 0;
  if (/^\(.*\)$/.test(raw)) return -Math.abs(n);
  return n;
};

export const parseISO = (v: unknown): string => {
  if (v instanceof Date && !isNaN(v.getTime())) {
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  if (!s) return '';
  const ok = (y: number, m: number, d: number) => {
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1990 && y <= 2100) {
      return `${y}-${pad(m)}-${pad(d)}`;
    }
    return '';
  };

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ok(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2,4})/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return ok(y, +m[2], +m[1]);
  }

  m = s.match(/^(\d{1,2})[\/\-. ]([A-Za-z]{3})[a-z]*[\/\-. ,]*(\d{2,4})/);
  if (m) {
    const mi = MON.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
    if (mi >= 0) {
      let y = +m[3];
      if (y < 100) y += 2000;
      return ok(y, mi + 1, +m[1]);
    }
  }

  return '';
};
