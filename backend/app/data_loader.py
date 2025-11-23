"""
Data loader for importing JSONL files into the database.
Groups entries by meeting_type or other grouping keys.
"""
import json
from typing import List, Dict, Any, Tuple
from sqlmodel import Session, select
from app.models.models import Report, Column, Entry
from app.utils.path_resolver import resolve_path, infer_column_type


def load_jsonl(file_path: str) -> List[Dict[str, Any]]:
    """Load entries from a JSONL file."""
    entries = []
    with open(file_path, 'r', encoding='utf-8') as f:
        for line_num, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                entry = json.loads(line)
                entries.append(entry)
            except json.JSONDecodeError as e:
                print(f"Error parsing line {line_num}: {e}")
                continue
    return entries


def group_entries_by_type(entries: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    """
    Group entries by meeting_type or other grouping key.
    If no grouping key found, all entries go into 'Development Projects'.
    """
    groups = {}
    
    for entry in entries:
        # Try to find a grouping key
        meeting_type = None
        
        # Check for meeting_type in various locations
        if 'meeting_type' in entry:
            meeting_type = entry['meeting_type']
        elif 'run_link_info' in entry and 'meeting_type' in entry.get('run_link_info', {}):
            meeting_type = entry['run_link_info']['meeting_type']
        
        # Default group name
        group_name = meeting_type if meeting_type else "Development Projects"
        
        if group_name not in groups:
            groups[group_name] = []
        groups[group_name].append(entry)
    
    return groups


def detect_common_columns(entries: List[Dict[str, Any]], max_sample: int = 100) -> List[Dict[str, Any]]:
    """
    Detect common columns from entries.
    Returns list of column definitions with key_path, label, type, etc.
    """
    columns = []
    sample = entries[:max_sample] if len(entries) > max_sample else entries
    
    # Common direct fields
    common_paths = [
        ('id', 'ID', 'string'),
        ('headline', 'Headline', 'string'),
        ('description', 'Description', 'string'),
        ('url', 'URL', 'string'),
        ('run_link_info.title', 'Meeting Title', 'string'),
        ('run_link_info.location', 'Location', 'string'),
        ('run_link_info.date', 'Date', 'datetime'),
        ('run_link_info.meeting_type', 'Meeting Type', 'string'),
        ('prediction.likelihood', 'Likelihood', 'number'),
        ('prediction.confidence', 'Confidence', 'number'),
        ('prediction.reason', 'Reason', 'string'),
    ]
    
    order = 0
    for key_path, label, suggested_type in common_paths:
        # Check if this path exists in any sample
        values = []
        for entry in sample:
            val = resolve_path(entry, key_path)
            if val is not None:
                values.append(val)
        
        if values:
            # Infer type from actual values
            inferred_type = infer_column_type(values)
            columns.append({
                'key_path': key_path,
                'label': label,
                'type': inferred_type,
                'order': order,
                'filterable': True,
                'single_value': True,
                'hidden': False
            })
            order += 1
    
    # Detect EAV attributes from values array
    eav_attributes = set()
    for entry in sample:
        values_array = entry.get('values', [])
        if isinstance(values_array, list):
            for val_obj in values_array:
                if isinstance(val_obj, dict) and 'attribute' in val_obj:
                    attr = val_obj['attribute']
                    if isinstance(attr, dict) and 'name' in attr:
                        eav_attributes.add(attr['name'])
    
    # Create columns for common EAV attributes
    for attr_name in sorted(eav_attributes):
        # Convert snake_case to Title Case for label
        label = attr_name.replace('_', ' ').title()
        key_path = f'values[attribute.name={attr_name}].value'
        
        # Sample values to infer type
        values = []
        for entry in sample:
            val = resolve_path(entry, key_path)
            if val is not None:
                values.append(val)
        
        if values:
            inferred_type = infer_column_type(values)
            columns.append({
                'key_path': key_path,
                'label': label,
                'type': inferred_type,
                'order': order,
                'filterable': True,
                'single_value': True,
                'hidden': False
            })
            order += 1
    
    return columns


def import_data(session: Session, file_path: str, owner_id: int = None) -> Dict[str, Any]:
    """
    Import data from JSONL file into database.
    
    Returns a summary of imported data.
    """
    # Load entries
    entries = load_jsonl(file_path)
    
    if not entries:
        return {
            'success': False,
            'error': 'No valid entries found in file',
            'reports_created': 0,
            'entries_created': 0
        }
    
    # Group entries
    groups = group_entries_by_type(entries)
    
    reports_created = 0
    entries_created = 0
    
    for group_name, group_entries in groups.items():
        # Create or get report
        existing_report = session.exec(
            select(Report).where(Report.name == group_name)
        ).first()
        
        if existing_report:
            report = existing_report
        else:
            report = Report(
                name=group_name,
                description=f"Automatically imported report for {group_name}",
                owner_id=owner_id,
                public=True,
                meta={"auto_imported": True, "entry_count": len(group_entries)}
            )
            session.add(report)
            session.commit()
            session.refresh(report)
            reports_created += 1
            
            # Detect and create columns
            column_defs = detect_common_columns(group_entries)
            for col_def in column_defs:
                column = Column(
                    report_id=report.id,
                    **col_def
                )
                session.add(column)
            session.commit()
        
        # Import entries
        for entry_data in group_entries:
            source_id = entry_data.get('id', str(hash(json.dumps(entry_data, sort_keys=True))))
            
            # Check if entry already exists
            existing_entry = session.exec(
                select(Entry).where(
                    Entry.report_id == report.id,
                    Entry.source_id == source_id
                )
            ).first()
            
            if not existing_entry:
                entry = Entry(
                    report_id=report.id,
                    source_id=source_id,
                    entry_json=entry_data
                )
                session.add(entry)
                entries_created += 1
        
        session.commit()
    
    return {
        'success': True,
        'reports_created': reports_created,
        'entries_created': entries_created,
        'total_entries': len(entries),
        'groups': list(groups.keys())
    }


def validate_jsonl(file_path: str) -> Tuple[bool, List[str]]:
    """
    Validate a JSONL file and return validation errors.
    
    Returns:
        (is_valid, list_of_errors)
    """
    errors = []
    
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            for line_num, line in enumerate(f, 1):
                line = line.strip()
                if not line:
                    continue
                try:
                    entry = json.loads(line)
                    if not isinstance(entry, dict):
                        errors.append(f"Line {line_num}: Entry must be a JSON object")
                except json.JSONDecodeError as e:
                    errors.append(f"Line {line_num}: Invalid JSON - {str(e)}")
    except FileNotFoundError:
        errors.append(f"File not found: {file_path}")
    except Exception as e:
        errors.append(f"Error reading file: {str(e)}")
    
    return (len(errors) == 0, errors)

