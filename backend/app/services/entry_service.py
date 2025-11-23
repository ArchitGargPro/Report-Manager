"""Service layer for entry operations."""
from typing import List, Dict, Any, Optional, Tuple
from sqlmodel import Session, select, func, or_
from app.models.models import Entry, Column
from app.schemas.schemas import FilterParam, EntryResponse
from app.utils.path_resolver import resolve_path
import json


def apply_filters(
    query,
    entries_json: List[Entry],
    filters: List[FilterParam],
    columns_map: Dict[str, Column]
) -> List[Entry]:
    """
    Apply filters to entries. For complex JSON path filters, use Python filtering.
    For simple fields, could use SQL (SQLite JSON functions), but for simplicity,
    we'll filter in Python for all cases.
    """
    if not filters:
        return entries_json
    
    filtered = []
    for entry in entries_json:
        match = True
        for filter_param in filters:
            key_path = filter_param.key
            op = filter_param.op
            filter_value = filter_param.value
            
            # Resolve the value from entry_json
            entry_value = resolve_path(entry.entry_json, key_path)
            
            # Apply operation
            if op == "eq":
                # Case-insensitive comparison for strings
                if isinstance(entry_value, str) and isinstance(filter_value, str):
                    if entry_value.lower() != filter_value.lower():
                        match = False
                        break
                elif entry_value != filter_value:
                    match = False
                    break
            elif op == "ne":
                # Case-insensitive comparison for strings
                if isinstance(entry_value, str) and isinstance(filter_value, str):
                    if entry_value.lower() == filter_value.lower():
                        match = False
                        break
                elif entry_value == filter_value:
                    match = False
                    break
            elif op == "lt":
                if entry_value is None or entry_value >= filter_value:
                    match = False
                    break
            elif op == "gt":
                if entry_value is None or entry_value <= filter_value:
                    match = False
                    break
            elif op == "lte":
                if entry_value is None or entry_value > filter_value:
                    match = False
                    break
            elif op == "gte":
                if entry_value is None or entry_value < filter_value:
                    match = False
                    break
            elif op == "contains":
                if entry_value is None:
                    match = False
                    break
                # Case-insensitive contains for strings
                entry_str = str(entry_value).lower()
                filter_str = str(filter_value).lower()
                if filter_str not in entry_str:
                    match = False
                    break
            elif op == "in":
                if entry_value is None or entry_value not in filter_value:
                    match = False
                    break
        
        if match:
            filtered.append(entry)
    
    return filtered


def sort_entries(
    entries: List[Entry],
    sort_key: Optional[str],
    sort_order: str = "asc"
) -> List[Entry]:
    """Sort entries by a key path."""
    if not sort_key:
        return entries
    
    def get_sort_value(entry: Entry):
        val = resolve_path(entry.entry_json, sort_key)
        # Handle None values - put them at the end
        if val is None:
            return (1, '')
        return (0, val)
    
    reverse = (sort_order == "desc")
    return sorted(entries, key=get_sort_value, reverse=reverse)


def get_entries(
    session: Session,
    report_id: int,
    page: int = 1,
    per_page: int = 25,
    sort: Optional[str] = None,
    filters: Optional[List[FilterParam]] = None,
    columns: Optional[List[str]] = None
) -> Tuple[List[EntryResponse], int]:
    """
    Get entries for a report with filtering, sorting, and pagination.
    """
    # Get all columns for the report
    columns_query = select(Column).where(Column.report_id == report_id)
    all_columns = session.exec(columns_query).all()
    columns_map = {col.key_path: col for col in all_columns}
    
    # Determine which columns to return
    if columns:
        requested_columns = [columns_map.get(key) for key in columns if key in columns_map]
    else:
        # Return visible columns
        requested_columns = [col for col in all_columns if not col.hidden]
    
    # Get all entries for the report
    entries_query = select(Entry).where(Entry.report_id == report_id)
    all_entries = session.exec(entries_query).all()
    
    # Apply filters
    if filters:
        all_entries = apply_filters(entries_query, all_entries, filters, columns_map)
    
    # Get total after filtering
    total = len(all_entries)
    
    # Apply sorting
    if sort:
        parts = sort.split('.')
        sort_key = parts[0]
        sort_order = parts[1] if len(parts) > 1 else "asc"
        all_entries = sort_entries(all_entries, sort_key, sort_order)
    else:
        # Default sort by created_at desc
        all_entries = sorted(all_entries, key=lambda e: e.created_at, reverse=True)
    
    # Apply pagination
    start = (page - 1) * per_page
    end = start + per_page
    page_entries = all_entries[start:end]
    
    # Build response entries
    response_entries = []
    for entry in page_entries:
        cell_value_map = {}
        for col in requested_columns:
            value = resolve_path(entry.entry_json, col.key_path, col.single_value)
            # Format value if needed
            formatted_value = format_value(value, col.type, col.format)
            cell_value_map[col.key_path] = formatted_value
        
        response_entries.append(EntryResponse(
            id=entry.id,
            source_id=entry.source_id,
            cell_value_map=cell_value_map,
            entry_json=entry.entry_json
        ))
    
    return response_entries, total


def format_value(value: Any, col_type: str, col_format: Optional[str]) -> Any:
    """Format a value based on column type and format."""
    if value is None:
        return None
    
    # For datetime/date/time types, return the raw value (ISO string) for frontend to format
    # Don't format dates here - let frontend handle formatting based on column.format
    if col_type in ('datetime', 'date', 'time'):
        # Ensure it's a string if it's a date-like value
        if isinstance(value, str):
            return value
        # If it's already formatted (from previous formatting), return as-is
        return value
    
    if col_format == "currency" and col_type == "number":
        try:
            return f"${float(value):,.2f}"
        except:
            return value
    elif col_format == "percent" and col_type == "number":
        try:
            return f"{float(value) * 100:.1f}%"
        except:
            return value
    elif col_format == "uppercase" and col_type == "string":
        return str(value).upper()
    elif col_format == "lowercase" and col_type == "string":
        return str(value).lower()
    elif col_format == "capitalize" and col_type == "string":
        return str(value).capitalize()
    
    return value


def create_entry(
    session: Session,
    report_id: int,
    source_id: str,
    entry_json: Dict[str, Any]
) -> Entry:
    """Create a new entry."""
    entry = Entry(
        report_id=report_id,
        source_id=source_id,
        entry_json=entry_json
    )
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry

