"""
Utilities for resolving complex key paths in JSON data.
Supports:
- Dot notation: entry.run_link_info.title
- Array indexing: entry.values[0].value
- Array filters: entry.values[attribute.name=applicant].value
- Wildcards: entry.values[].value (returns first or comma-joined)
"""
import re
from typing import Any, Optional, List


def resolve_path(data: dict, path: str, single_value: bool = True) -> Any:
    """
    Resolve a complex path in a JSON object.
    
    Args:
        data: The JSON object to query
        path: The path expression (e.g., "entry.values[attribute.name=applicant].value")
        single_value: If True, return first match or comma-joined string for arrays
    
    Returns:
        The resolved value or None if not found
    """
    # Remove 'entry.' prefix if present
    if path.startswith('entry.'):
        path = path[6:]
    
    try:
        return _resolve_path_recursive(data, path, single_value)
    except (KeyError, IndexError, TypeError, AttributeError):
        return None


def _resolve_path_recursive(data: Any, path: str, single_value: bool) -> Any:
    """Recursive helper for path resolution."""
    if not path:
        return data
    
    # Match array filter pattern: [attribute.name=value]
    array_filter_match = re.match(r'^([^\[]+)?\[([^\]]+)\](.*)$', path)
    
    if array_filter_match:
        prefix, filter_expr, rest = array_filter_match.groups()
        
        # Navigate to the array
        if prefix:
            data = _get_nested_value(data, prefix)
        
        if not isinstance(data, list):
            return None
        
        # Apply filter
        if filter_expr == '':
            # Empty brackets [] - return first item or all items
            if single_value and len(data) > 0:
                if rest:
                    return _resolve_path_recursive(data[0], rest.lstrip('.'), single_value)
                return data[0]
            else:
                # Return all items
                results = []
                for item in data:
                    if rest:
                        val = _resolve_path_recursive(item, rest.lstrip('.'), single_value)
                        if val is not None:
                            results.append(val)
                    else:
                        results.append(item)
                return results if not single_value else ', '.join(str(r) for r in results) if results else None
        
        # Check if it's an index [0], [1], etc.
        if filter_expr.isdigit():
            index = int(filter_expr)
            if index < len(data):
                if rest:
                    return _resolve_path_recursive(data[index], rest.lstrip('.'), single_value)
                return data[index]
            return None
        
        # Parse filter expression like "attribute.name=applicant"
        filter_match = re.match(r'^([^=]+)=(.+)$', filter_expr)
        if filter_match:
            filter_path, filter_value = filter_match.groups()
            filter_value = filter_value.strip('"\'')
            
            # Find matching items
            matches = []
            for item in data:
                item_val = _get_nested_value(item, filter_path)
                if item_val == filter_value:
                    matches.append(item)
            
            if not matches:
                return None
            
            if rest:
                # Resolve rest of path on matched items
                results = []
                for item in matches:
                    val = _resolve_path_recursive(item, rest.lstrip('.'), single_value)
                    if val is not None:
                        results.append(val)
                
                if single_value and results:
                    return results[0]
                elif results:
                    return results
                return None
            else:
                return matches[0] if single_value else matches
        
        return None
    
    # Simple dot notation
    parts = path.split('.', 1)
    key = parts[0]
    rest = parts[1] if len(parts) > 1 else ''
    
    if isinstance(data, dict) and key in data:
        value = data[key]
        if rest:
            return _resolve_path_recursive(value, rest, single_value)
        return value
    
    return None


def _get_nested_value(data: Any, path: str) -> Any:
    """Get a nested value using dot notation."""
    parts = path.split('.')
    current = data
    for part in parts:
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


def infer_column_type(values: List[Any]) -> str:
    """
    Infer the type of a column from sample values.
    
    Returns: string|number|boolean|datetime|array
    """
    if not values:
        return "string"
    
    # Filter out None values
    non_none_values = [v for v in values if v is not None]
    if not non_none_values:
        return "string"
    
    # Check if all values are of the same type
    first_val = non_none_values[0]
    
    if isinstance(first_val, bool):
        return "boolean"
    elif isinstance(first_val, (int, float)):
        return "number"
    elif isinstance(first_val, list):
        return "array"
    elif isinstance(first_val, str):
        # Check if it's a date/datetime
        if _is_datetime_string(first_val):
            return "datetime"
        return "string"
    
    return "string"


def _is_datetime_string(s: str) -> bool:
    """Check if a string looks like a datetime."""
    from dateutil import parser
    try:
        parser.parse(s)
        # Additional check: must contain date-like patterns
        return bool(re.search(r'\d{4}[-/]\d{2}[-/]\d{2}', s))
    except:
        return False

