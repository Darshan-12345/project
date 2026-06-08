# Nature Tek Solar - Frontend

React + Vite + Tailwind CSS 4 SPA for the Nature Tek Solar Project Tracking & Management System.

## Structure

```
frontend/
├── src/
│   ├── components/    UI components
│   ├── pages/         Route pages
│   ├── services/      Data services (mock/API)
│   ├── mocks/         Mock data
│   ├── hooks/         React hooks
│   └── lib/           API utilities
├── shared/            Shared types & Zod schemas (@nature-tek/shared)
├── index.html
├── vite.config.ts
└── package.json
```

## Quick Start

From the **project root**:

```bash
pnpm install
pnpm dev:frontend
```

Or from this folder:

```bash
pnpm install
pnpm dev
```

App runs at **http://localhost:5173**

## Environment

Copy `.env.example` to `.env` or set in the root `.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

The Vite dev server proxies `/api` requests to the Express backend on port 5000.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Vite dev server |
| `pnpm build` | Production build → `dist/` |
| `pnpm preview` | Preview production build |

## Backend Integration

The frontend uses mock services by default. To connect to the Express backend:

1. Start backend: `npm run dev` in `../backend`
2. Set `VITE_API_URL=http://localhost:5000/api`

The `src/lib/api.ts` utility handles JWT auth headers automatically.
