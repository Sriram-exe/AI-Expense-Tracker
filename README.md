# AI Expense Tracker

A full-stack personal finance app with AI-powered insights with gemini API key, budget tracking, savings goals, and spending analytics — built with React, Node.js, and PostgreSQL.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Chart.js |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL 14+ |
| Auth | JWT + bcrypt |
| AI | Google Gemini 2.0 Flash |

---

## Features

- **Authentication** — Register, login, logout with JWT
- **Transactions** — Add, edit, delete, filter, and export (CSV/JSON)
- **Categories** — Default categories + create your own
- **Budgets** — Set monthly budgets per category with overspending alerts
- **Savings Goals** — Set goals with deadlines and track time-based progress
- **Analytics Dashboard** — Pie/bar charts, category breakdown, month-over-month comparison
- **AI Insights** — Gemini-powered spending analysis + rule-based budget alerts with actionable suggestions + savings goal motivational messages
- **Income Settings** — Set base monthly income + add one-time extra income (bonus, freelance) per month

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- A [Google Gemini API key](https://aistudio.google.com/app/apikey)

---

## Setup

### 1. Clone and install

```bash
# Root (backend)
npm install

# Frontend
cd frontend
npm install
```

### 2. Create the database

```bash
createdb expense_tracker
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=expense_tracker
DB_USER=postgres
DB_PASSWORD=your_password

JWT_SECRET=your_jwt_secret

PORT=5000
NODE_ENV=development

GEMINI_API_KEY=your_gemini_api_key
```

Frontend `.env` (`frontend/.env`):

```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Run database migrations

```bash
# Core schema
psql -U postgres -d expense_tracker -f src/db/schema.sql

# Extra income adjustments table
psql -U postgres -d expense_tracker -f src/db/migrate-income-adjustments.sql
```

### 5. Seed default categories

```bash
npx ts-node --transpile-only src/db/seed.ts
```

---

## Running the App

Open two terminals:

**Terminal 1 — Backend:**
```bash
npx ts-node --transpile-only src/index.ts
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- Health check: http://localhost:5000/health

---

## Project Structure

```
├── src/
│   ├── db/              # Schema, migrations, seed
│   ├── middleware/      # JWT auth middleware
│   ├── routes/          # API route handlers
│   ├── services/        # Business logic
│   ├── types/           # TypeScript models
│   └── index.ts         # Express app entry point
│
├── frontend/
│   └── src/
│       ├── components/  # UI components
│       ├── contexts/    # Auth + DataRefresh contexts
│       ├── pages/       # Route pages
│       ├── utils/       # API client (api.ts)
│       └── App.tsx      # Router setup
│
└── tests/
    ├── unit/            # Service and route unit tests
    └── integration/     # Auth integration tests
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET/POST/PUT/DELETE | `/api/transactions` | Transaction CRUD |
| GET | `/api/transactions/export` | Export CSV/JSON |
| GET/POST | `/api/categories` | Category management |
| GET/POST/PUT/DELETE | `/api/budgets` | Budget management |
| GET/POST/DELETE | `/api/savings-goals` | Savings goals |
| GET/PUT | `/api/users/profile` | User profile & income |
| GET/POST/DELETE | `/api/income-adjustments` | Per-month extra income |
| GET | `/api/analytics/summary` | Spending summary |
| GET | `/api/analytics/trends` | Monthly trends |
| GET | `/api/insights` | AI + rule-based insights |

---

## Updating the Gemini API Key

When your Gemini API key expires, update it in `.env`:

```env
GEMINI_API_KEY=your_new_key_here
```

Then restart the backend. No frontend changes needed.

---

## Running Tests

```bash
# Backend unit tests
npm test

# Single run (no watch)
npx jest --passWithNoTests
```
