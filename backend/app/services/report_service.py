"""Service layer for report operations."""
from typing import List, Dict, Any, Optional, Tuple
from sqlmodel import Session, select, func, or_, and_
from app.models.models import Report, Column, Entry
from app.schemas.schemas import (
    ReportCreate, ReportUpdate, ReportResponse,
    ColumnResponse, FilterUIMetadata
)
from app.utils.path_resolver import resolve_path
import json


def create_report(session: Session, report_data: ReportCreate, owner_id: int) -> Report:
    """Create a new report."""
    report = Report(
        name=report_data.name,
        description=report_data.description,
        owner_id=owner_id,
        public=report_data.public,
        meta=report_data.meta
    )
    session.add(report)
    session.commit()
    session.refresh(report)
    return report


def get_report(session: Session, report_id: int) -> Optional[Report]:
    """Get a report by ID with its columns."""
    report = session.get(Report, report_id)
    return report


def list_reports(
    session: Session,
    page: int = 1,
    per_page: int = 20,
    search: Optional[str] = None,
    sort: str = "created_at.desc"
) -> Tuple[List[Report], int]:
    """List reports with pagination and search."""
    query = select(Report)
    
    # Apply search filter
    if search:
        query = query.where(
            or_(
                Report.name.contains(search),
                Report.description.contains(search)
            )
        )
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    total = session.exec(count_query).one()
    
    # Apply sorting
    if sort == "created_at.desc":
        query = query.order_by(Report.created_at.desc())
    elif sort == "created_at.asc":
        query = query.order_by(Report.created_at.asc())
    elif sort == "name.asc":
        query = query.order_by(Report.name.asc())
    elif sort == "name.desc":
        query = query.order_by(Report.name.desc())
    
    # Apply pagination
    query = query.offset((page - 1) * per_page).limit(per_page)
    
    reports = session.exec(query).all()
    return reports, total


def update_report(session: Session, report_id: int, report_data: ReportUpdate) -> Optional[Report]:
    """Update a report."""
    report = session.get(Report, report_id)
    if not report:
        return None
    
    if report_data.name is not None:
        report.name = report_data.name
    if report_data.description is not None:
        report.description = report_data.description
    if report_data.public is not None:
        report.public = report_data.public
    if report_data.meta is not None:
        report.meta = report_data.meta
    
    from datetime import datetime
    report.updated_at = datetime.utcnow()
    
    session.add(report)
    session.commit()
    session.refresh(report)
    return report


def delete_report(session: Session, report_id: int) -> bool:
    """Delete a report and all associated data."""
    report = session.get(Report, report_id)
    if not report:
        return False
    
    session.delete(report)
    session.commit()
    return True


def get_report_columns(session: Session, report_id: int) -> List[Column]:
    """Get all columns for a report, ordered."""
    query = select(Column).where(Column.report_id == report_id).order_by(Column.order)
    columns = session.exec(query).all()
    return columns


def get_preview_columns(session: Session, report_id: int, limit: int = 5) -> List[str]:
    """Get preview column labels for a report."""
    columns = get_report_columns(session, report_id)
    visible_columns = [col for col in columns if not col.hidden][:limit]
    return [col.label for col in visible_columns]


def column_to_response(column: Column) -> ColumnResponse:
    """Convert a Column model to ColumnResponse with filter UI metadata."""
    filter_ui = None
    
    if column.filterable:
        if column.type == "number":
            filter_ui = FilterUIMetadata(
                ops=["eq", "lt", "gt", "lte", "gte", "range"],
                min=None,
                max=None
            )
        elif column.type == "string":
            filter_ui = FilterUIMetadata(
                ops=["eq", "contains", "in"],
                suggestions=None
            )
        elif column.type == "boolean":
            filter_ui = FilterUIMetadata(
                ops=["eq"]
            )
        elif column.type == "datetime":
            filter_ui = FilterUIMetadata(
                ops=["eq", "lt", "gt", "range"]
            )
        elif column.type == "array":
            filter_ui = FilterUIMetadata(
                ops=["contains", "in"]
            )
    
    return ColumnResponse(
        id=column.id,
        report_id=column.report_id,
        key_path=column.key_path,
        label=column.label,
        type=column.type,
        format=column.format,
        order=column.order,
        width=column.width,
        pinned=column.pinned,
        hidden=column.hidden,
        filterable=column.filterable,
        single_value=column.single_value,
        filter_ui=filter_ui
    )

