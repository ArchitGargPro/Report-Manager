"""Reports API routes."""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select, func
from app.db.database import get_session
from app.models.models import User
from app.schemas.schemas import (
    ReportCreate, ReportUpdate, ReportResponse, ReportListResponse,
    PaginatedResponse, PaginationMeta
)
from app.services import (
    create_report, get_report, list_reports, update_report, delete_report,
    get_report_columns, get_preview_columns, column_to_response
)
from app.auth.auth import get_current_user, get_current_admin_user

router = APIRouter(prefix="/api/v1/reports", tags=["reports"])


@router.get("", response_model=PaginatedResponse)
def get_reports(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    sort: str = Query("created_at.desc"),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """List all reports with pagination."""
    reports, total = list_reports(session, page, per_page, search, sort)
    
    # Build response with preview columns and entry count
    data = []
    for report in reports:
        preview_cols = get_preview_columns(session, report.id)
        # Get entry count
        from app.models.models import Entry
        entry_count = session.exec(select(func.count()).where(Entry.report_id == report.id)).one()
        data.append(ReportListResponse(
            id=report.id,
            name=report.name,
            description=report.description,
            created_at=report.created_at,
            preview_columns=preview_cols,
            entry_count=entry_count
        ))
    
    return PaginatedResponse(
        data=data,
        meta=PaginationMeta(page=page, per_page=per_page, total=total)
    )


@router.get("/{report_id}", response_model=ReportResponse)
def get_report_detail(
    report_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get a specific report with full details including columns."""
    report = get_report(session, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    columns = get_report_columns(session, report_id)
    column_responses = [column_to_response(col) for col in columns]
    
    return ReportResponse(
        id=report.id,
        name=report.name,
        description=report.description,
        created_at=report.created_at,
        updated_at=report.updated_at,
        owner_id=report.owner_id,
        public=report.public,
        meta=report.meta,
        columns=column_responses
    )


@router.post("", response_model=ReportResponse)
def create_new_report(
    report_data: ReportCreate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Create a new report (admin only)."""
    report = create_report(session, report_data, admin.id)
    
    return ReportResponse(
        id=report.id,
        name=report.name,
        description=report.description,
        created_at=report.created_at,
        updated_at=report.updated_at,
        owner_id=report.owner_id,
        public=report.public,
        meta=report.meta,
        columns=[]
    )


@router.put("/{report_id}", response_model=ReportResponse)
def update_report_detail(
    report_id: int,
    report_data: ReportUpdate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Update a report (admin only)."""
    report = update_report(session, report_id, report_data)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    columns = get_report_columns(session, report_id)
    column_responses = [column_to_response(col) for col in columns]
    
    return ReportResponse(
        id=report.id,
        name=report.name,
        description=report.description,
        created_at=report.created_at,
        updated_at=report.updated_at,
        owner_id=report.owner_id,
        public=report.public,
        meta=report.meta,
        columns=column_responses
    )


@router.delete("/{report_id}")
def delete_report_endpoint(
    report_id: int,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Delete a report (admin only)."""
    success = delete_report(session, report_id)
    if not success:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"success": True}

