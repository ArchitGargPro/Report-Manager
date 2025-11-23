"""Service layer for column operations."""
from typing import Optional
from sqlmodel import Session
from datetime import datetime
from app.models.models import Column
from app.schemas.schemas import ColumnCreate, ColumnUpdate


def create_column(session: Session, report_id: int, column_data: ColumnCreate) -> Column:
    """Create a new column for a report."""
    column = Column(
        report_id=report_id,
        key_path=column_data.key_path,
        label=column_data.label,
        type=column_data.type,
        format=column_data.format,
        order=column_data.order,
        width=column_data.width,
        pinned=column_data.pinned,
        hidden=column_data.hidden,
        filterable=column_data.filterable,
        single_value=column_data.single_value
    )
    session.add(column)
    session.commit()
    session.refresh(column)
    return column


def update_column(session: Session, column_id: int, column_data: ColumnUpdate) -> Optional[Column]:
    """Update a column."""
    column = session.get(Column, column_id)
    if not column:
        return None
    
    update_data = column_data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(column, key, value)
    
    column.updated_at = datetime.utcnow()
    
    session.add(column)
    session.commit()
    session.refresh(column)
    return column


def delete_column(session: Session, column_id: int) -> bool:
    """Delete a column."""
    column = session.get(Column, column_id)
    if not column:
        return False
    
    session.delete(column)
    session.commit()
    return True

