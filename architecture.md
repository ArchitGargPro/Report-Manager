# GGPanel Architecture

This document explains the key design decisions and architectural choices made in building GGPanel.

## Overview

GGPanel is a reporting platform designed to handle flexible, EAV-style data with powerful table features. The architecture prioritizes:

1. **Flexibility**: Support arbitrary JSON structures via EAV
2. **Performance**: Server-side pagination/filtering for scalability
3. **Usability**: Rich table features (resize, reorder, pin, filter)
4. **Shareability**: URL-based state persistence

## Technology Stack

### Backend

- **FastAPI**: Modern, fast Python web framework with automatic OpenAPI docs
- **SQLModel**: Type-safe ORM combining SQLAlchemy and Pydantic
- **SQLite**: Lightweight database for development (easily migrated to PostgreSQL)
- **JWT + bcrypt**: Industry-standard authentication
- **Uvicorn**: ASGI server for production-ready performance

**Why FastAPI?**
- Automatic API documentation
- Type safety with Pydantic
- Fast performance (comparable to Node.js)
- Async support for future scaling

### Frontend

- **React 18**: Component-based UI library
- **Vite**: Fast build tool with HMR
- **TypeScript**: Type safety across the frontend
- **TanStack Query**: Server state management with caching
- **TanStack Table**: Powerful headless table library
- **Zustand**: Lightweight state management for UI state
- **React Router**: Client-side routing

**Why TanStack Table?**
- Headless (full styling control)
- Built-in column resizing, sorting, filtering
- Excellent TypeScript support
- Extensible architecture

## Data Model

### Why EAV (Entity-Attribute-Value)?

The data source contains entries with:
1. Common fields (`id`, `headline`, `description`, `url`)
2. Nested objects (`run_link_info`)
3. **Variable attribute-value pairs** in `values[]` arrays

Example:
```json
{
  "id": "entry-1",
  "headline": "Development Project",
  "values": [
    {"attribute": {"name": "applicant"}, "value": "John Doe"},
    {"attribute": {"name": "project_status"}, "value": "approved"},
    {"attribute": {"name": "estimated_cost"}, "value": 1000000}
  ]
}
```

**Problem**: Traditional relational schema requires predefined columns. EAV data has dynamic attributes that vary per entry.

**Solution**: 
- Store full entry as JSON in `entry_json` column
- Define `columns` table to map "virtual columns" to JSON paths
- Use path resolver to extract values at query time

### Column Key Paths

We support complex path expressions:

- **Dot notation**: `entry.run_link_info.title`
- **Array indexing**: `entry.values[0].value`
- **Filtered arrays**: `entry.values[attribute.name=applicant].value`
- **Wildcards**: `entry.values[].value` (returns first or comma-joined)

**Implementation**: `backend/app/utils/path_resolver.py`

This allows columns to reference any path in the JSON, making the system extremely flexible.

## Server-Side vs Client-Side Operations

### Server-Side

✅ **Pagination**: Always server-side for scalability  
✅ **Sorting**: Extracted values sorted in Python  
✅ **Filtering**: Applied before pagination  

**Tradeoff**: For SQLite, we load all entries and filter in Python. For production with PostgreSQL, we'd use JSON operators (e.g., `->`, `->>`, `@>`) for efficient SQL filtering.

### Client-Side

✅ **Column resizing**: Instant UX  
✅ **Column reordering**: Visual only  
✅ **Column hide/show**: Instant toggle  

**Tradeoff**: Column state persisted in URL and localStorage, synced with backend on save.

## Filtering Architecture

### Filter Metadata

Each column includes `filter_ui` metadata:

```json
{
  "key": "prediction.confidence",
  "type": "number",
  "filterable": true,
  "filter_ui": {
    "ops": ["eq", "lt", "gt", "lte", "gte", "range"],
    "min": 0,
    "max": 1
  }
}
```

**Frontend** generates appropriate UI:
- **Number**: Comparison operators (equals, less than, greater than, etc.)
- **String**: Text search (equals, contains, in)
- **Date/Time/DateTime**: Date/time picker with "before", "after", "on or before", "on or after" operators
- **Boolean**: True/False dropdown

### Filter Encoding

Filters are sent as JSON:

```json
[
  {"key": "project_status", "op": "eq", "value": "approved"},
  {"key": "prediction.confidence", "op": "gte", "value": 0.8},
  {"key": "created_date", "op": "before", "value": "2025-11-10T00:00:00.000Z"}
]
```

**Date/Time Filter Operators**:
- `before` → mapped to `lt` (less than)
- `after` → mapped to `gt` (greater than)
- `on or before` → `lte` (less than or equal)
- `on or after` → `gte` (greater than or equal)

All date/time values are stored and compared as ISO 8601 strings.

In URLs, filters are base64-encoded to avoid large query strings.

## URL State Management

### Persisted Parameters

- `page`, `per_page`: Pagination
- `sort`: e.g., `prediction.confidence.desc`
- `filters`: Base64-encoded JSON array
- `columns_order`: Comma-separated keys
- `columns_widths`: `key:width,key:width`
- `hidden_columns`: Comma-separated keys
- `pinned_columns`: `left:a,b|right:c`
- `pinned_rows`: Comma-separated entry IDs

**Example URL:**
```
/reports/1?page=2&per_page=25&sort=headline.asc&columns_order=headline,status&hidden_columns=id&filters=W3sia2V5IjoicHJvamVjdF9zdGF0dXMiLCJvcCI6ImVxIiwidmFsdWUiOiJhcHByb3ZlZCJ9XQ==
```

**Benefit**: Users can share exact views. Clicking a shared link reconstructs the table state precisely.

### Implementation

See `frontend/src/utils/urlState.ts`:
- `serializeTableState()`: State → URL params
- `parseTableState()`: URL params → State
- `generateShareURL()`: Full URL with state

## Authentication & Security

### JWT Flow

1. User logs in: `POST /api/v1/auth/login`
2. Backend verifies password (bcrypt)
3. Backend returns JWT token + user info
4. Frontend stores token in localStorage
5. All API requests include: `Authorization: Bearer <token>`
6. Backend verifies token on each request

**Token Payload:**
```json
{
  "sub": 1,  // user_id
  "exp": 1234567890  // expiration
}
```

**Secret Key**: Hardcoded for demo; should be environment variable in production.

### Role-Based Access Control

- **User**: Can view reports
- **Admin**: Can create/update/delete reports, manage columns, bulk upload

**Implementation**: `get_current_admin_user` dependency in FastAPI routes.

### Security Considerations

✅ Passwords hashed with bcrypt  
✅ JWT tokens short-lived (24 hours)  
✅ CORS restricted to frontend origin  
⚠️ No refresh tokens (would add in production)  
⚠️ No rate limiting (could add with `slowapi`)  
⚠️ SECRET_KEY should be in environment variables  

## Data Import & Grouping

### JSONL Import

1. Upload JSONL file via `POST /admin/bulk-upload`
2. Backend validates each line
3. Entries grouped by `meeting_type` (or default to "Development Projects")
4. For each group:
   - Create or get report
   - Auto-detect columns from sample entries
   - Insert entries with full JSON
5. Return summary: reports created, entries created

**Column Detection**: `backend/app/data_loader.py`

- Scans common paths (headline, description, url, run_link_info.*, prediction.*)
- Scans EAV attributes in `values[]` arrays
- Infers types (string, number, boolean, datetime, array)
- Creates column definitions with order

**Tradeoff**: Auto-detection is heuristic. Admin can refine columns in Manage UI.

## Performance Considerations

### Current (SQLite)

- **Strengths**: Simple setup, no external dependencies
- **Limitations**: 
  - JSON filtering done in Python (not SQL)
  - All entries loaded for sorting/filtering
  - Concurrent writes limited

**Acceptable for**: <10k entries per report, <10 concurrent users

### Scaling to PostgreSQL

**Changes needed:**

1. **Database**:
   ```python
   engine = create_engine("postgresql://user:pass@host/db")
   ```

2. **JSON Queries**:
   Use PostgreSQL JSON operators:
   ```sql
   WHERE entry_json->'prediction'->>'confidence' > '0.8'
   ```

3. **Indexing**:
   ```sql
   CREATE INDEX idx_entry_json_prediction 
   ON entries USING gin ((entry_json -> 'prediction'));
   ```

4. **Sorting**:
   ```sql
   ORDER BY entry_json->'prediction'->>'confidence' DESC
   ```

**Expected Performance**: 100k+ entries, subsecond queries

### Frontend Optimization

✅ **React Query**: Caching and deduplication  
✅ **TanStack Table**: Virtualization support (not currently used; add for 1000+ rows)  
⚠️ **Bundle Size**: Could add code splitting  

**Future**: Add `react-virtual` for row virtualization if displaying 500+ rows per page.

## Column Configuration Management

### Storage

- Column configs stored in `columns` table
- Each column has: key_path, label, type, format, order, width, pinned, hidden, filterable, single_value
- **Column Types**: `string`, `number`, `boolean`, `datetime`, `date`, `time`, `array`
- **Format**: Used for display (e.g., `dd/MM/yyyy` for dates, `currency` for numbers)
- **single_value**: When `false`, column can contain arrays of values

### UI Flow

1. Admin opens "Manage Columns" modal from report detail page
2. Inline editing of label, type, format, order, flags
3. Add new columns with "Add Column" button
4. On save, batch update via API
5. React Query invalidates cache
6. Report page refetches and re-renders table

**Date/Time Handling**:
- All date/time values stored as ISO 8601 strings in database
- Frontend displays using column `format` (default: `dd/MM/yyyy HH:mm` for datetime, `dd/MM/yyyy` for date, `HH:mm` for time)
- Date pickers: date-only for `date`, time-only for `time`, both for `datetime`

**Multiple Values**:
- When `single_value` is `false`, form shows multiple inputs with add/remove buttons
- Table displays arrays as comma-separated formatted values
- Supports all types: boolean checkboxes, date pickers, number inputs, text inputs

**Tradeoff**: Batch update (not real-time). Alternative: WebSocket for live updates (overkill for admin use case).

## Testing Strategy

### Backend Tests

**Unit Tests** (`backend/tests/`):
- `test_auth.py`: Login, token generation, role checks
- `test_path_resolver.py`: Path resolution edge cases
- `test_data_loader.py`: JSONL validation, import logic
- `test_reports_api.py`: CRUD operations
- `test_entries_api.py`: Pagination, filtering, sorting

**Coverage Goal**: >80%

### Frontend Tests

**Component Tests**:
- `SmartTable.test.tsx`: Column resizing, sorting, filtering
- `CellRenderer.test.tsx`: Type-specific rendering
- `urlState.test.ts`: Serialization/deserialization

**Integration Tests** (with MSW):
- Mock API responses
- Test full user flows (login → view report → filter)

**Coverage Goal**: >70%

### Manual Testing Checklist

- [ ] Login with admin and user
- [ ] List reports, search, toggle grid/list view
- [ ] Click report card to navigate (verify buttons don't trigger navigation)
- [ ] View report, paginate
- [ ] Resize, reorder, hide columns
- [ ] Filter by different types (especially date/time with "before"/"after")
- [ ] Sort ascending/descending (verify pinned rows stay on top)
- [ ] Share URL and verify state restoration
- [ ] Admin: Upload JSONL
- [ ] Admin: Manage columns (add, edit, delete)
- [ ] Admin: Add entry with multiple values (when single_value is false)
- [ ] Admin: Edit/delete entries via three-dot menu
- [ ] Admin: Delete entries and reports
- [ ] Verify date/time display uses column format
- [ ] Verify time picker shows only time, date picker shows only date

## Deployment Considerations

### Backend

**Production Setup**:
```bash
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

**Environment Variables**:
- `DATABASE_URL`: PostgreSQL connection string
- `SECRET_KEY`: JWT secret (generate with `openssl rand -hex 32`)
- `CORS_ORIGINS`: Allowed frontend origins

**Migrations**: Use Alembic for schema changes

### Frontend

**Build**:
```bash
yarn build
```

**Serve**: Use nginx or CDN for static files

**Environment**:
- `VITE_API_URL`: Backend API URL

### Docker

**Example `docker-compose.yml`**:
```yaml
services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgresql://user:pass@db/ggpanel
    depends_on:
      - db
  
  frontend:
    build: ./frontend
    ports:
      - "80:80"
  
  db:
    image: postgres:15
    environment:
      POSTGRES_DB: ggpanel
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
```

## Tradeoffs & Future Improvements

### Current Tradeoffs

| Decision | Benefit | Cost | Mitigation |
|----------|---------|------|------------|
| SQLite | Easy setup | Limited scale | Migrate to PostgreSQL |
| JSON storage | Flexibility | Query performance | Add indexes, PostgreSQL JSON ops |
| Python filtering | Simple code | Slower than SQL | Move to SQL for large datasets |
| No row virtualization | Simpler code | Struggles with 500+ rows | Add `react-virtual` |
| No refresh tokens | Simpler auth | Less secure | Add refresh token flow |
| Hardcoded SECRET_KEY | Easy dev | Security risk | Use env vars |
| ISO date storage | Consistent format | Timezone handling | Always use UTC, display localized |
| Multiple values as arrays | Flexible data | More complex UI | Array input components with add/remove |
| Client-side date formatting | Fast display | Format consistency | Use date-fns with column format |

### Roadmap

**Phase 2** (Performance):
- [ ] Migrate to PostgreSQL
- [ ] Add JSON indexes
- [ ] SQL-based filtering and sorting
- [ ] Row virtualization for large tables
- [ ] Optimize date/time filtering with proper indexes

**Phase 3** (Features):
- [ ] Advanced filter builder UI (range sliders, multi-select)
- [ ] Export to CSV/Excel
- [ ] Scheduled reports
- [ ] Real-time updates (WebSocket)
- [ ] Audit log
- [ ] Column templates/presets
- [ ] Bulk edit entries

**Phase 4** (Enterprise):
- [ ] Multi-tenancy
- [ ] Advanced RBAC
- [ ] OAuth integration
- [ ] Kubernetes deployment

## Conclusion

GGPanel's architecture balances **flexibility** (EAV support), **usability** (rich table features), and **simplicity** (minimal dependencies). The design makes pragmatic tradeoffs suitable for small-to-medium datasets, with a clear path to scale.

Key innovations:
1. **Path resolver** for flexible JSON querying
2. **URL state** for perfect shareability
3. **Auto-detection** for zero-config data import
4. **Headless table** for full UI control
5. **Multiple values support** with array inputs and display
6. **Type-specific date/time handling** with separate date, time, and datetime types
7. **ISO format consistency** for date/time storage and comparison

## Recent Updates

### Date/Time Improvements
- Separate `date`, `time`, and `datetime` column types
- ISO 8601 format for all date/time storage
- Column format configuration for display (e.g., `dd/MM/yyyy HH:mm`)
- Date/time filters with "before" and "after" operators
- Type-specific pickers: date-only, time-only, or both

### Multiple Values Support
- Arrays supported when `single_value` is `false`
- Form inputs: multiple fields with add/remove buttons
- Table display: comma-separated formatted values
- Supports all types: boolean, date, time, datetime, string, number

### UI/UX Enhancements
- Clickable report cards (whole item navigates)
- Grid/list view toggle
- Entry count display instead of column count
- Three-dot menu for row actions
- Pinned rows stay on top after sorting
- Breadcrumb navigation
- About page with markdown content
- Improved filter UI with type-specific inputs

For questions or contributions, see the main [README.md](./README.md).

