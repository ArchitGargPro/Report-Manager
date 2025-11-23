"""Tests for path resolver utility."""
import pytest
from app.utils.path_resolver import resolve_path, infer_column_type


def test_resolve_simple_path():
    """Test simple dot notation path."""
    data = {"name": "John", "age": 30}
    assert resolve_path(data, "name") == "John"
    assert resolve_path(data, "age") == 30


def test_resolve_nested_path():
    """Test nested object path."""
    data = {
        "user": {
            "profile": {
                "name": "Jane"
            }
        }
    }
    assert resolve_path(data, "user.profile.name") == "Jane"


def test_resolve_array_index():
    """Test array indexing."""
    data = {
        "items": ["a", "b", "c"]
    }
    assert resolve_path(data, "items[0]") == "a"
    assert resolve_path(data, "items[2]") == "c"


def test_resolve_filtered_array():
    """Test filtered array path."""
    data = {
        "values": [
            {"attribute": {"name": "applicant"}, "value": "John Doe"},
            {"attribute": {"name": "status"}, "value": "approved"}
        ]
    }
    assert resolve_path(data, "values[attribute.name=applicant].value") == "John Doe"
    assert resolve_path(data, "values[attribute.name=status].value") == "approved"


def test_resolve_missing_path():
    """Test missing path returns None."""
    data = {"name": "John"}
    assert resolve_path(data, "missing") is None
    assert resolve_path(data, "user.profile.name") is None


def test_infer_column_type():
    """Test column type inference."""
    assert infer_column_type(["hello", "world"]) == "string"
    assert infer_column_type([1, 2, 3]) == "number"
    assert infer_column_type([True, False]) == "boolean"
    assert infer_column_type([["a"], ["b"]]) == "array"
    assert infer_column_type(["2024-01-01", "2024-12-31"]) == "datetime"


def test_infer_column_type_empty():
    """Test empty values default to string."""
    assert infer_column_type([]) == "string"
    assert infer_column_type([None, None]) == "string"

