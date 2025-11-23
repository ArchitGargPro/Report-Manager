# GGPanel - Reporting Platform

A minimal, clean, responsive reporting platform that lists reports and shows report entries in a powerful, reusable data table.

**Stack:**
- Backend: Python / FastAPI
- Frontend: React + Vite + TypeScript
- Database: SQLite (for development)
- Theme: White background, black/gray text, primary color `#2563eb`

## Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+
- yarn

### Setup

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd gatherGov
   ```

2. **Backend Setup**
   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   touch yarn.lock  # Create empty yarn.lock for standalone project
   yarn install
   ```

4. **Seed the Database**
   ```bash
   cd backend
   python seed_users.py
   python load_data.py data.jsonl
   ```

5. **Run the Application**
   
   **Option 1: Use the start-all script (recommended)**
   ```bash
   # From project root
   ./start-all.sh
   ```
   
   **Option 2: Run separately**
   
   Terminal 1 (Backend):
   ```bash
   cd backend
   source venv/bin/activate
   ./run.sh
   # Or: python -m uvicorn app.main:app --reload --port 8000
   ```
   
   Terminal 2 (Frontend):
   ```bash
   cd frontend
   yarn dev
   ```

6. **Access the Application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:8000
   - API Docs: http://localhost:8000/docs

### Default Credentials

- **Admin**: uid=`admin`, password=`admin123`
- **User**: uid=`user`, password=`user123`

## Project Structure

```
/gatherGov
  /backend          # FastAPI backend
    /app
      /api          # API routes
      /models       # Database models
      /services     # Business logic
      /auth         # Authentication
      /db           # Database connection
      /schemas      # Pydantic schemas
      /utils        # Utilities (path resolver)
      main.py       # FastAPI app entry
      data_loader.py # JSONL import logic
    /tests          # Backend tests
    data.jsonl      # Sample data
    credentials.json.sample
    seed_users.py
    load_data.py
    run.sh
    requirements.txt
    
  /frontend         # React + Vite frontend
    /src
      /components   # Reusable components
      /pages        # Page components
      /services     # API services
      /stores       # Zustand stores
      /styles       # CSS styles
      /utils        # Utilities
      App.tsx
      main.tsx
    package.json
    
  README.md         # This file
  architecture.md   # Architecture decisions
  start-all.sh      # Start both servers
```

## Features

### Core Features

- ✅ **Reports List**: Browse all available reports with search, grid/list view toggle, clickable cards
- ✅ **Report Detail**: View entries in a powerful SmartTable with breadcrumb navigation
- ✅ **SmartTable**: 
  - Column resizing, reordering, hide/show
  - Row and column pinning (left only for columns)
  - Server-side pagination
  - Server-side filtering and sorting
  - Markdown rendering in cells (for string types)
  - Multiple data types (string, number, boolean, datetime, date, time, array)
  - Value formatting (currency, percent, date formats)
  - Multiple values support (arrays when single_value is false)
  - Date/time filters with "before" and "after" operators
- ✅ **URL State Persistence**: Share exact view via URL
- ✅ **Admin Panel**: Manage reports and column configurations
- ✅ **Bulk Upload**: Import JSONL files (available on reports list page)
- ✅ **Authentication**: JWT-based with role-based access control
- ✅ **About Page**: Display project information from ABOUT.md
- ✅ **Entry Management**: Add, edit, delete entries (admin only)
- ✅ **Row Actions**: Three-dot menu for edit, delete, pin/unpin rows

### Data Model

- **EAV Support**: Flexible `values` arrays in entries with attribute-value pairs
- **Complex Path Resolution**: `entry.values[attribute.name=applicant].value`
- **Auto-detection**: Columns auto-detected from JSONL data
- **Grouping**: Entries grouped by `meeting_type` into separate reports
- **Multiple Values**: Support for array values when `single_value` is false
- **Date/Time Types**: Separate `date`, `time`, and `datetime` column types with ISO format storage

## API Examples

### Authentication

```bash
# Login
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"uid": "admin", "password": "admin123"}'
```

### Reports

```bash
# List reports
curl http://localhost:8000/api/v1/reports \
  -H "Authorization: Bearer <token>"

# Get report detail
curl http://localhost:8000/api/v1/reports/1 \
  -H "Authorization: Bearer <token>"
```

### Entries

```bash
# Get entries with filtering
curl "http://localhost:8000/api/v1/reports/1/entries?page=1&per_page=25&sort=prediction.confidence.desc&filters=%5B%7B%22key%22%3A%22project_status%22%2C%22op%22%3A%22eq%22%2C%22value%22%3A%22approved%22%7D%5D" \
  -H "Authorization: Bearer <token>"

# Create entry (admin only)
curl -X POST http://localhost:8000/api/v1/reports/1/entries \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"source_id": "entry-123", "entry_json": {"headline": "New Entry"}}'

# Update entry (admin only)
curl -X PUT http://localhost:8000/api/v1/reports/1/entries/123 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"entry_json": {"headline": "Updated Entry"}}'

# Delete entry (admin only)
curl -X DELETE http://localhost:8000/api/v1/reports/1/entries/123 \
  -H "Authorization: Bearer <token>"
```

### Bulk Upload

```bash
# Upload JSONL file
curl -X POST http://localhost:8000/api/v1/admin/bulk-upload \
  -H "Authorization: Bearer <token>" \
  -F "file=@data.jsonl"
```

## Example Share URL

```
http://localhost:5173/reports/1?page=2&per_page=25&columns_order=headline,prediction.confidence,project_status&hidden_columns=id&pinned_columns=status&pinned_rows=1,2&filters=W3sia2V5IjoicHJlZGljdGlvbi5jb25maWRlbmNlIiwib3AiOiJndGUiLCJ2YWx1ZSI6MC44fV0%3D
```

This URL preserves:
- Current page and items per page
- Column order, widths, and hidden columns
- Pinned columns (left) and pinned rows
- Active filters (base64-encoded JSON)
- Sort order

**Filter Example** (decoded):
```json
[
  {
    "key": "prediction.confidence",
    "op": "gte",
    "value": 0.8
  },
  {
    "key": "created_date",
    "op": "before",
    "value": "2025-11-10T00:00:00.000Z"
  }
]
```

## Testing

### Backend Tests

```bash
cd backend
pytest tests/
```

### Frontend Tests

```bash
cd frontend
yarn test
```

## Development

### Backend Development

```bash
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend Development

```bash
cd frontend
yarn dev
```

### Linting

**Backend:**
```bash
cd backend
black app/
ruff app/
```

**Frontend:**
```bash
cd frontend
yarn lint
```

## Production Build

### Backend

```bash
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

For production with multiple workers:
```bash
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### Frontend

```bash
cd frontend
yarn build
# Output in dist/ folder
# Serve with nginx or any static file server
```

For preview:
```bash
yarn preview
```

## Key Features Details

### Date/Time Handling
- **Storage**: All date/time values stored as ISO 8601 strings (UTC)
- **Types**: Separate `date`, `time`, and `datetime` column types
- **Display**: Uses column `format` configuration (default: `dd/MM/yyyy` for date, `HH:mm` for time, `dd/MM/yyyy HH:mm` for datetime)
- **Input**: Type-specific pickers (date-only, time-only, or both)
- **Filters**: "Before" and "After" operators for date/time columns

### Multiple Values Support
- When `single_value` is `false`, columns can contain arrays
- **Form**: Multiple inputs with add/remove buttons
- **Display**: Comma-separated formatted values
- **Types**: Supports arrays for all types (boolean, date, time, datetime, string, number)

### Filtering
- **Date/Time**: "Before", "After", "On or Before", "On or After"
- **Number**: Equals, Not Equals, Less Than, Greater Than, etc.
- **String**: Equals, Not Equals, Contains, In (comma-separated)
- **Boolean**: Equals (True/False)
- Filters encoded as base64 JSON in URLs

### UI/UX
- **Clickable Cards**: Entire report card navigates (buttons don't trigger navigation)
- **Grid/List View**: Toggle between views
- **Entry Counts**: Shows actual entry count, not column count
- **Row Actions**: Three-dot menu for edit, delete, pin/unpin
- **Pinned Rows**: Stay on top even after sorting
- **Breadcrumbs**: Navigation back to home
- **About Page**: Markdown content display

## Architecture

See [architecture.md](./architecture.md) for detailed design decisions.

## Troubleshooting

### Backend Issues
- **Port 8000 in use**: Change port in `run.sh` or use `--port` flag
- **Database locked**: Close other connections or restart
- **Import errors**: Check JSONL format, ensure valid JSON per line

### Frontend Issues
- **Port 5173 in use**: Vite will auto-increment to 5174
- **API connection errors**: Verify backend is running on port 8000
- **Token issues**: Clear localStorage and login again
- **TypeScript errors**: Run `yarn dlx @yarnpkg/sdks vscode` to update SDKs

### Common Issues
- **"Invalid date" in table**: Check column format configuration, ensure ISO format in data
- **Filters not working**: Verify column is marked as `filterable: true`
- **Columns not showing**: Check `hidden` flag and column visibility dropdown

## License

MIT

