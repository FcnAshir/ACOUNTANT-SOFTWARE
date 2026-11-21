# M.A FIROZ & COMPANY · Full-Stack Accounts Desk

A modern, full-stack Next.js web application built with TypeScript, Tailwind CSS, and App Router for **M.A Firoz & Company**, replacing the legacy single-file HTML/JS desk with an enterprise-ready accounting system.

---

## 🌟 Key Features & Converted Modules

1. **Dashboard & Live Analytics (Home)**
   - Real-time digital clock with 12-hour AM/PM format, live seconds, and date.
   - 4 High-level Executive KPIs: Total Receivables (Tea + Malka + Soap), Cash Balance (Cash Ledger + DL Cash), Cheques in Hand, and Expenses This Month.
   - Quick-action colored module cards with live balances matching the original desk design.

2. **Ledgers (6 Integrated Books)**
   - **Tea Ledger** (Debtor receivable book)
   - **Malka Ledger** (Debtor receivable book)
   - **Soap Ledger** (Debtor receivable book)
   - **DL Cash Detail** (Cash recovery & route expenses)
   - **Cash Ledger** (Office safe & bank transactions)
   - **Daily Expenses** (Operational godown, electricity, bills)
   - Features in each ledger:
     - Real-time running balance calculation.
     - Party/Head autocomplete datalist.
     - Interactive sidebar grouping balances by party (clicking any party immediately filters the ledger and recalculates that party's specific running statement).
     - Full CSV statement export.
     - 2-step safe entry deletion.

3. **Credit Bill Generator (`/api/bills`)**
   - Customer bill creator with product selection from active Rate Lists.
   - Dynamic price basis selector (`Retail`, `Trade`, `Net Price`, `Purchase Net`, etc.).
   - Automatic line-item rate population and instant subtotal, discount, and total calculation.
   - **Auto-Ledger Posting**: Saving a bill automatically creates a corresponding debit transaction in the selected ledger (`tea`, `malka`, or `soap`) linked to the bill number!
   - WhatsApp & SMS receipt formatting with 1-click clipboard copy.
   - Printable invoice layout.
   - Cascade delete (deleting a bill automatically removes its corresponding linked debit in the ledger).

4. **Cheques in Hand Management (`/api/cheques`)**
   - Track received cheques by party, bank name, cheque number, amount, and due date.
   - Intelligent status badges: `Overdue` (red alert), `Due Today` (amber alert), `Due Soon` (within 3 days).
   - Status filters: `All`, `In hand`, `Deposited`, `Cleared`, `Bounced`.
   - Real-time inline status updater.
   - Export cheques register to CSV.

5. **Rate Lists (PR & Standard)**
   - **Rate List PR**: Custom distribution formula columns:
     - Net Price: `Trade - Offer - Extra`
     - Pur Net Price: `Net * (1 - 0.055)`
     - Plus 0.5%: `Net * 1.005`
     - Plus 1%: `Pur * 1.01`
     - Plus 1.5%: `Pur * 1.015`
   - **Rate List Standard**:
     - Net Price: `Trade - Offer`
     - Plus 2.5%: `Net * 1.025`
     - Plus 0.5%: `Net + (Plus 2.5% * 0.005)`
   - Inline editable spreadsheet grid with automatic calculation of shaded formula columns.
   - Search products, add new rows, export to CSV, and track audit notes.

6. **Monthly Flow Statements & SVG Dual-Bar Charts**
   - **Tea Flow** & **Malka Flow**:
     - Aggregated month-by-month opening balance, billed (Dr), received (Cr), and closing balance.
     - Interactive SVG bar chart comparing billed vs received collections with hover tooltips and dynamic Y-axis scaling.

7. **Consolidated Executive Summary**
   - Consolidated trial balance across all 6 books.
   - Top 10 outstanding debtors ranking.
   - Top 10 operational expense heads (this month vs all time).
   - Direct jump navigation to specific party ledgers.

8. **Excel / CSV Migration & Backup Recovery**
   - Universal file reader for `.xlsx`, `.xls`, and `.csv` files using `xlsx`.
   - Intelligent regex-based column auto-mapping and header row detection.
   - Live interactive validation table before importing (flags missing dates, parties, or amounts).
   - Duplicate entry prevention toggle.
   - Download sample CSV templates.
   - Complete 1-click JSON database backup and restore (with Merge or Clean Replace options).

---

## 🛠️ Tech Stack & Architecture

- **Framework**: Next.js 16 (App Router, Turbopack)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, CSS Custom Properties (Light/Dark themes), Custom Typography (`Archivo`, `IBM Plex Sans`, `IBM Plex Mono` with tabular numbers).
- **Icons**: Lucide React
- **Spreadsheet Engine**: SheetJS (`xlsx`)
- **Persistence Layer**: Server-side JSON database repository with atomic file write swaps (`data/accounts.json`), preventing file corruption and supporting multi-user synchronization.

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Build & Run for Production
```bash
npm run build
npm run start
```

---

## 📂 Project Directory Layout

```
ma-firoz-accounts-desk/
├── app/
│   ├── api/
│   │   ├── backup/route.ts      # Full JSON backup export & restore
│   │   ├── bills/route.ts       # Bill creation with ledger auto-posting
│   │   ├── cheques/route.ts     # Cheque register & status transitions
│   │   ├── entries/route.ts     # General ledger entries CRUD
│   │   ├── import/route.ts      # Bulk Excel/CSV import handler
│   │   ├── rates/route.ts       # PR and Standard rate lists API
│   │   └── stats/route.ts       # Real-time aggregated financial stats
│   ├── globals.css              # Custom themes (light/dark) & typography
│   ├── layout.tsx               # Root layout & Google Fonts integration
│   └── page.tsx                 # Main application page
├── components/
│   ├── AccountsDesk.tsx         # Central state manager & router
│   ├── BillView.tsx             # Credit Bill generator & invoice printer
│   ├── ChequesView.tsx          # Cheque management with alerts
│   ├── FlowView.tsx             # Monthly recovery charts & statements
│   ├── Header.tsx               # Top navigation bar & theme switcher
│   ├── HomeView.tsx             # Executive dashboard & clock
│   ├── ImportBackupView.tsx     # Excel importer & backup manager
│   ├── LedgerView.tsx           # Reusable party & cash ledger view
│   ├── RatesView.tsx            # Live editable rate list matrix
│   └── SummaryView.tsx          # Cross-book summary & debtor rankings
├── data/
│   └── accounts.json            # Persistent atomic JSON database
├── lib/
│   ├── db.ts                    # Server-side repository & atomic write lock
│   ├── format.ts                # Pakistani Rupee (PKR), dates & math helpers
│   ├── rates.ts                 # Formulas for PR & Standard rate lists
│   ├── seed.ts                  # Seed data generator for initial launch
│   └── types.ts                 # Core TypeScript data contracts
└── package.json
```
