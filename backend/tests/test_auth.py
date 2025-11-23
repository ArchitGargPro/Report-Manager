"""Tests for authentication."""
import pytest
from app.auth.auth import get_password_hash, verify_password, create_access_token, decode_token


def test_password_hashing():
    """Test password hashing and verification."""
    password = "test123"
    hashed = get_password_hash(password)
    
    assert hashed != password
    assert verify_password(password, hashed)
    assert not verify_password("wrong", hashed)


def test_jwt_token():
    """Test JWT token creation and decoding."""
    data = {"sub": 123}
    token = create_access_token(data)
    
    assert isinstance(token, str)
    
    decoded = decode_token(token)
    assert decoded["sub"] == 123
    assert "exp" in decoded


def test_invalid_token():
    """Test invalid token raises exception."""
    with pytest.raises(Exception):
        decode_token("invalid_token")

