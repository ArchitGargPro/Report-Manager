# GGPanel Frontend

React + Vite + TypeScript frontend for the GGPanel reporting platform.

## Setup

1. **Install dependencies**
   ```bash
   touch yarn.lock  # Create empty yarn.lock for standalone project
   yarn install
   ```

2. **Run development server**
   ```bash
   yarn dev
   ```

3. **Access app**
   Open http://localhost:5173

## Scripts

- `yarn dev` - Start development server
- `yarn build` - Build for production
- `yarn preview` - Preview production build
- `yarn lint` - Run ESLint

## Features

### SmartTable Component

The core table component supports:
- **Column Management**:
  - Column resizing (drag resize handles)
  - Column reordering (drag column headers)
  - Column hide/show (columns dropdown menu)
  - Column pinning (left only)
- **Data Display**:
  - Server-side pagination
  - Server-side filtering with type-specific operators
  - Server-side sorting
  - Markdown rendering (for string type cells via MDViewer)
  - Multiple data types: `string`, `number`, `boolean`, `datetime`, `date`, `time`, `array`
  - Value formatting from column config (currency, percent, date formats)
  - Multiple values support (arrays displayed as comma-separated when `single_value` is false)
- **Row Management**:
  - Row pinning (pin/unpin via three-dot menu)
  - Pinned rows stay on top after sorting
  - Row actions menu (three-dot menu for edit, delete, pin/unpin)
- **Filtering**:
  - Type-specific filter operators
  - Date/time filters: "before", "after", "on or before", "on or after"
  - Number filters: equals, less than, greater than, etc.
  - String filters: equals, contains, in (comma-separated)
  - Boolean filters: equals (true/false)

### URL State Management

All table state is persisted in URL query parameters:
- `page`, `per_page` - Pagination
- `sort` - Sort column and direction (e.g., `headline.asc`)
- `filters` - Active filters (base64-encoded JSON array)
- `columns_order` - Column order (comma-separated)
- `columns_widths` - Column widths (`key:width,key:width`)
- `hidden_columns` - Hidden columns (comma-separated)
- `pinned_columns` - Pinned columns (left only, comma-separated)
- `pinned_rows` - Pinned row IDs (comma-separated)

Share button copies the full URL to clipboard with all state parameters.

### Entry Management

**Add Entry Modal**:
- Form fields based on column configuration
- Type-specific inputs:
  - String/Number: Text/number inputs
  - Boolean: Checkbox
  - Date: Date picker only
  - Time: Time picker only
  - DateTime: Date and time picker
- Multiple values support: Add/remove array items when `single_value` is false
- JSON input option for advanced users
- Automatically converts dates to ISO format before saving

**Edit Entry**:
- Pre-fills form with existing entry data
- Resolves EAV paths correctly
- Updates entry via PUT endpoint

**Delete Entry**:
- Confirmation dialog
- Admin only

### Pages

- `/` - Reports list (with grid/list view toggle, search, clickable cards)
- `/reports/:id` - Report detail with SmartTable and breadcrumb navigation
- `/about` - About page displaying content from ABOUT.md
- `/login` - Login page

### State Management

- **TanStack Query** - Server state (reports, entries)
- **Zustand** - UI state (column configs, sidebar state)
- **React Router** - Routing

## Development

### Project Structure

```
src/
  components/
    Table/          # SmartTable, CellRenderer, TableToolbar, AddEntryModal
    Header/         # App header with user info and navigation
    Modal/          # Modal component
    ShareButton/    # Share button
    Auth/           # Login component
    EmptyState/     # Empty state component
    Sidebar/        # Collapsible sidebar for reports list
    MDViewer/       # Markdown viewer component
    ConfirmDialog/  # Confirmation dialog component
  pages/
    ReportsList/    # Reports list page (grid/list view)
    ReportDetail/   # Report detail page with breadcrumb
    About/          # About page
    ManageReportDialog/  # Column config modal
  services/
    api.ts          # API client
  stores/
    authStore.ts    # Auth state
    uiStore.ts      # UI state
  utils/
    urlState.ts     # URL state utilities
  styles/
    theme.css       # Global styles
```

### Adding a New Page

1. Create page component in `src/pages/`
2. Add route in `src/App.tsx`
3. Add navigation link in `src/components/Header/Header.tsx`

### API Configuration

Backend API URL is configured in `vite.config.ts` proxy settings (default: `http://127.0.0.1:8000`).

For production, set `VITE_API_URL` environment variable.

**Authentication**:
- Token stored in localStorage as `access_token`
- Sent in `Authorization: Bearer <token>` header
- Auto-redirects to login if token is missing or invalid

**Error Handling**:
- 401/403 errors trigger logout and redirect to login
- Network errors show user-friendly messages
- API errors logged to console for debugging

## Build

```bash
yarn build
```

Output in `dist/` folder. Serve with any static file server.

## Testing

```bash
yarn test
```

Tests use:
- **Vitest** - Test runner
- **React Testing Library** - Component testing
- **MSW** - API mocking

