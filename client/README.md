# JobTrack — frontend

React 19 + Vite SPA for JobTrack. See the repository-root `README.md` for setup and the full run-book.

## Commands

```bash
npm install    # first time
npm run dev    # dev server on http://localhost:5173 (proxies /api -> :3000)
npm run build  # production bundle -> dist/
npm run preview# serve the production bundle
npm run lint   # ESLint
```

## Structure

- `src/index.css` — design tokens (colors, type, spacing, radius) and global styles
- `src/App.jsx` — app shell, view switching, keyboard shortcut (`N`), skip link
- `src/contexts/ApplicationContext.jsx` — reducer state: list, filters, pagination, status totals, toasts
- `src/components/PipelineSummary/` — left rail with per-status counts and status filters
- `src/components/ApplicationList/` — toolbar (search, sort, dates), application rows with inline status change, pagination
- `src/components/ApplicationForm/` — create/edit form
- `src/utils/` — date formatting, status metadata, filter helpers; each has a `node:test` suite

Run utility tests with:

```bash
node --test src/utils/*.test.js
```
