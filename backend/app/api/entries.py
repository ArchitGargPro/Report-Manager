"""Entries API routes."""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session
import json
from app.db.database import get_session
from app.models.models import User
from app.schemas.schemas import (
    EntryCreate, EntriesResponse, PaginationMeta, FilterParam
)
from app.services import get_entries, create_entry
from app.auth.auth import get_current_user, get_current_admin_user

router = APIRouter(prefix="/api/v1/reports", tags=["entries"])


@router.get("/{report_id}/entries", response_model=EntriesResponse)
def get_report_entries(
    report_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    sort: Optional[str] = None,
    filters: Optional[str] = None,  # JSON-encoded list of FilterParam
    columns: Optional[str] = None,  # Comma-separated column keys
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get entries for a report with filtering, sorting, and pagination."""
    # Parse filters
    filter_list = None
    if filters:
        try:
            filter_data = json.loads(filters)
            filter_list = [FilterParam(**f) for f in filter_data]
        except (json.JSONDecodeError, ValueError) as e:
            raise HTTPException(status_code=400, detail=f"Invalid filters format: {str(e)}")
    
    # Parse columns
    column_list = None
    if columns:
        column_list = [c.strip() for c in columns.split(',') if c.strip()]
    
    # Get entries
    entries, total = get_entries(
        session,
        report_id,
        page,
        per_page,
        sort,
        filter_list,
        column_list
    )
    
    return EntriesResponse(
        data=entries,
        meta=PaginationMeta(page=page, per_page=per_page, total=total)
    )


def convert_dates_to_iso(entry_json: dict, columns: list, report_id: int, session: Session) -> dict:
    """Convert date strings to ISO format (with time) based on column configuration."""
    from datetime import datetime
    import re
    
    def convert_value(value: any, key_path: str) -> any:
        if value is None:
            return value
        
        # Check if this key matches a datetime column
        matching_col = next((col for col in columns if col.key_path == key_path or key_path.endswith('.' + col.key_path)), None)
        
        if matching_col and matching_col.type in ('datetime', 'date', 'time') and isinstance(value, str):
            try:
                # If already in full ISO format with time, keep it as-is
                if re.match(r'^\d{4}-\d{2}-\d{2}T\d{1}\d{2}:\d{2}:\d{2}', value) or value.endswith('Z') or '+' in value:
                    return value
                
                # If already in YYYY-MM-DD format (date-only), convert to ISO with time (midnight UTC)
                if re.match(r'^\d{4}-\d{2}-\d{2}$', value):
                    # Parse as date and convert to ISO with time
                    date_obj = datetime.strptime(value, '%Y-%m-%d')
                    return date_obj.isoformat() + 'Z'
                
                # Try parsing MM/DD/YYYY format
                date_match = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})$', value)
                if date_match:
                    month, day, year = date_match.groups()
                    date_obj = datetime(int(year), int(month), int(day))
                    return date_obj.isoformat() + 'Z'
                else:
                    # Try parsing as ISO or standard date
                    try:
                        date_obj = datetime.fromisoformat(value.replace('Z', '+00:00'))
                        return date_obj.isoformat() + 'Z'
                    except:
                        # Try standard date parsing
                        try:
                            date_obj = datetime.strptime(value, '%Y-%m-%d')
                            return date_obj.isoformat() + 'Z'
                        except:
                            return value
            except:
                return value
        
        if isinstance(value, dict):
            return {k: convert_value(v, f"{key_path}.{k}" if key_path else k) for k, v in value.items()}
        elif isinstance(value, list):
            return [convert_value(item, key_path) for item in value]
        
        return value
    
    return convert_value(entry_json, '')


@router.post("/{report_id}/entries")
def create_report_entry(
    report_id: int,
    entry_data: EntryCreate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Create a new entry for a report (admin only)."""
    # Convert dates to ISO format before saving
    from app.models.models import Column
    from sqlmodel import select
    
    columns_query = select(Column).where(Column.report_id == report_id)
    all_columns = session.exec(columns_query).all()
    
    converted_json = convert_dates_to_iso(entry_data.entry_json, all_columns, report_id, session)
    entry = create_entry(session, report_id, entry_data.source_id, converted_json)
    return {"id": entry.id, "source_id": entry.source_id}


@router.put("/{report_id}/entries/{entry_id}")
def update_report_entry(
    report_id: int,
    entry_id: int,
    entry_data: EntryCreate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Update an entry (admin only)."""
    from app.models.models import Entry
    from sqlmodel import select
    
    entry = session.exec(select(Entry).where(Entry.id == entry_id, Entry.report_id == report_id)).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    
    # Convert dates to ISO format before saving
    from app.models.models import Column
    from sqlmodel import select
    
    columns_query = select(Column).where(Column.report_id == report_id)
    all_columns = session.exec(columns_query).all()
    
    converted_json = convert_dates_to_iso(entry_data.entry_json, all_columns, report_id, session)
    
    entry.source_id = entry_data.source_id
    entry.entry_json = converted_json
    session.add(entry)
    session.commit()
    session.refresh(entry)
    
    return {"id": entry.id, "source_id": entry.source_id}


@router.delete("/{report_id}/entries/{entry_id}")
def delete_report_entry(
    report_id: int,
    entry_id: int,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Delete an entry (admin only)."""
    from app.models.models import Entry
    from sqlmodel import select
    
    entry = session.exec(select(Entry).where(Entry.id == entry_id, Entry.report_id == report_id)).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    
    session.delete(entry)
    session.commit()
    
    return {"success": True}

