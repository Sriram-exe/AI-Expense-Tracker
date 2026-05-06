# AI Expense Tracker - Frontend

React-based frontend application for the AI Expense Tracker, built with TypeScript, Tailwind CSS, and Chart.js.

## Tech Stack

- **React 18+** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **React Router** - Client-side routing
- **Tailwind CSS** - Styling
- **Chart.js** - Data visualizations
- **React Chart.js 2** - React wrapper for Chart.js

## Project Structure

```
frontend/
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── Layout.tsx
│   │   └── ProtectedRoute.tsx
│   ├── contexts/         # React contexts
│   │   └── AuthContext.tsx
│   ├── pages/            # Page components
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── TransactionsPage.tsx
│   │   ├── BudgetsPage.tsx
│   │   ├── SavingsGoalsPage.tsx
│   │   └── SettingsPage.tsx
│   ├── utils/            # Utility functions
│   │   └── api.ts        # API client with auth
│   ├── App.tsx           # Main app component
│   ├── main.tsx          # Entry point
│   └── index.css         # Global styles
├── public/               # Static assets
├── index.html            # HTML template
├── vite.config.ts        # Vite configuration
├── tailwind.config.js    # Tailwind configuration
├── tsconfig.json         # TypeScript configuration
└── package.json          # Dependencies
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Backend API running on http://localhost:5000

### Installation

1. Install dependencies:
```bash
cd frontend
npm install
```

2. Create environment file:
```bash
cp .env.example .env
```

3. Update `.env` with your API URL if different from default:
```
VITE_API_URL=http://localhost:5000/api
```

### Development

Start the development server:
```bash
npm run dev
```

The application will be available at http://localhost:3000

### Building for Production

Build the application:
```bash
npm run build
```

Preview the production build:
```bash
npm run preview
```

## Features

### Implemented (Task 12)

- ✅ Project structure with React + TypeScript
- ✅ Tailwind CSS styling setup
- ✅ Chart.js integration
- ✅ API client with authentication headers
- ✅ React Router navigation structure
- ✅ Authentication context and protected routes
- ✅ Login and registration pages
- ✅ Main layout with navigation
- ✅ Placeholder pages for all routes

### To Be Implemented

- [ ] Transaction management (Task 14)
- [ ] Category management (Task 15)
- [ ] Budget management (Task 16)
- [ ] Savings goals tracking (Task 17)
- [ ] Analytics dashboard with charts (Task 18)
- [ ] AI insights panel (Task 19)
- [ ] Data export functionality (Task 20)

## API Client

The API client (`src/utils/api.ts`) provides:

- Automatic JWT token management
- Authentication headers for protected endpoints
- Type-safe API methods
- Error handling with custom ApiError class
- Support for all backend endpoints

### Usage Example

```typescript
import { api } from '@/utils/api';

// Login
const { token, userId } = await api.auth.login(email, password);

// Create transaction
const { transaction } = await api.transactions.create({
  amount: 50.00,
  categoryId: 'category-id',
  date: '2024-01-15',
  description: 'Groceries'
});

// Get analytics
const summary = await api.analytics.summary({
  startDate: '2024-01-01',
  endDate: '2024-01-31'
});
```

## Authentication

The app uses JWT-based authentication:

1. User logs in or registers
2. Token is stored in localStorage
3. Token is automatically included in API requests
4. Protected routes redirect to login if not authenticated
5. Logout clears the token

## Styling

Tailwind CSS is configured with:

- Custom color palette (primary colors)
- Utility classes for common patterns
- Component classes (btn-primary, input-field, card, etc.)
- Responsive design utilities

## Development Notes

- The dev server proxies `/api` requests to the backend (configured in vite.config.ts)
- Hot module replacement (HMR) is enabled for fast development
- TypeScript strict mode is enabled for type safety
- Path aliases are configured (`@/` maps to `src/`)

## Next Steps

Continue with Task 13 to implement authentication UI components, then proceed with transaction management, analytics, and other features according to the implementation plan.
