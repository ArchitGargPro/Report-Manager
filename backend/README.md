# GGPanel Backend

FastAPI backend for the GGPanel reporting platform.

## Setup

1. **Create virtual environment**
   ```bash
   python3 -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Seed database**
   ```bash
   python seed_users.py
   python load_data.py data.jsonl
   ```

4. **Run server**
   ```bash
   ./run.sh
   # Or: python -m uvicorn app.main:app --reload --port 8000
   ```

## API Documentation

Visit http://localhost:8000/docs for interactive API documentation (Swagger UI).

## API Endpoints

### Authentication
- `POST /api/v1/auth/login` - Login (returns JWT token and user info)
- `POST /api/v1/auth/register` - Register new user (admin only)

### Reports
- `GET /api/v1/reports` - List reports (paginated, searchable, includes entry_count)
- `GET /api/v1/reports/{id}` - Get report details with columns
- `POST /api/v1/reports` - Create report (admin only)
- `PUT /api/v1/reports/{id}` - Update report (admin only)
- `DELETE /api/v1/reports/{id}` - Delete report (admin only, cascades entries and columns)

### Entries
- `GET /api/v1/reports/{id}/entries` - List entries (paginated, filterable, sortable)
  - Query params: `page`, `per_page`, `sort`, `filters` (base64-encoded JSON)
  - Returns: entries with `cell_value_map` (resolved values) and `entry_json` (raw)
- `POST /api/v1/reports/{id}/entries` - Create entry (admin only)
  - Body: `{source_id: string, entry_json: object}`
  - Automatically converts date/time values to ISO format based on column config
- `PUT /api/v1/reports/{id}/entries/{entry_id}` - Update entry (admin only)
  - Body: `{entry_json: object}`
  - Automatically converts date/time values to ISO format
- `DELETE /api/v1/reports/{id}/entries/{entry_id}` - Delete entry (admin only)

### Columns
- `POST /api/v1/reports/{id}/columns` - Create column (admin only)
  - Body: `{key_path, label, type, format?, order, hidden, filterable, single_value, width?, pinned?}`
  - Types: `string`, `number`, `boolean`, `datetime`, `date`, `time`, `array`
- `PUT /api/v1/reports/{id}/columns/{col_id}` - Update column (admin only)
- `DELETE /api/v1/reports/{id}/columns/{col_id}` - Delete column (admin only)

### Admin
- `POST /api/v1/admin/bulk-upload` - Bulk upload JSONL file
  - Form data: `file` (multipart/form-data)
  - Returns: `{reports_created: int, entries_created: int, errors?: []}`

## Testing

```bash
pytest tests/ -v
```

## Scripts

- `seed_users.py` - Seed users from credentials.json
- `load_data.py` - Import data from JSONL file

## Environment Variables

- `DATABASE_URL` - Database connection string (default: sqlite:///./db.sqlite)
- `SECRET_KEY` - JWT secret key (default: hardcoded for development)

## Development

### Run with auto-reload
```bash
python -m uvicorn app.main:app --reload --port 8000
```

### Database Migrations

For SQLite in development, tables are auto-created on startup.

For production with PostgreSQL, use Alembic:
```bash
alembic init migrations
alembic revision --autogenerate -m "Initial migration"
alembic upgrade head
```

