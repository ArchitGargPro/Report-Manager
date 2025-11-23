"""Admin API routes."""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlmodel import Session
from app.db.database import get_session
from app.models.models import User
from app.data_loader import import_data, validate_jsonl
from app.auth.auth import get_current_admin_user
import tempfile
import os

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


@router.post("/bulk-upload")
async def bulk_upload(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """
    Bulk upload entries from a JSONL file (admin only).
    Validates format and imports data.
    """
    # Check file extension
    if not file.filename.endswith(('.jsonl', '.json')):
        raise HTTPException(
            status_code=400,
            detail="File must be .jsonl or .json format"
        )
    
    # Save uploaded file temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix='.jsonl') as tmp_file:
        content = await file.read()
        tmp_file.write(content)
        tmp_path = tmp_file.name
    
    try:
        # Validate file
        is_valid, errors = validate_jsonl(tmp_path)
        if not is_valid:
            return {
                "success": False,
                "errors": errors
            }
        
        # Import data
        result = import_data(session, tmp_path, admin.id)
        return result
    
    finally:
        # Clean up temp file
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

