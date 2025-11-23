"""Columns API routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session
from app.db.database import get_session
from app.models.models import User
from app.schemas.schemas import ColumnCreate, ColumnUpdate, ColumnResponse
from app.services import create_column, update_column, delete_column
from app.services.report_service import column_to_response
from app.auth.auth import get_current_admin_user

router = APIRouter(prefix="/api/v1/reports", tags=["columns"])


@router.post("/{report_id}/columns", response_model=ColumnResponse)
def create_column_endpoint(
    report_id: int,
    column_data: ColumnCreate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Create a new column for a report (admin only)."""
    column = create_column(session, report_id, column_data)
    return column_to_response(column)


@router.put("/{report_id}/columns/{column_id}", response_model=ColumnResponse)
def update_column_endpoint(
    report_id: int,
    column_id: int,
    column_data: ColumnUpdate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Update a column (admin only)."""
    column = update_column(session, column_id, column_data)
    if not column:
        raise HTTPException(status_code=404, detail="Column not found")
    return column_to_response(column)


@router.delete("/{report_id}/columns/{column_id}")
def delete_column_endpoint(
    report_id: int,
    column_id: int,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Delete a column (admin only)."""
    success = delete_column(session, column_id)
    if not success:
        raise HTTPException(status_code=404, detail="Column not found")
    return {"success": True}

