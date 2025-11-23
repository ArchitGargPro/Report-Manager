from datetime import datetime
from typing import Optional, Any
from sqlmodel import SQLModel, Field, Relationship, JSON, Column as SQLColumn
from sqlalchemy import Text, Index


class User(SQLModel, table=True):
    __tablename__ = "users"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    uid: str = Field(unique=True, index=True)
    name: str
    password_hash: str
    role: str = Field(default="user")  # 'admin' or 'user'
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Report(SQLModel, table=True):
    __tablename__ = "reports"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    owner_id: Optional[int] = Field(default=None, foreign_key="users.id")
    public: bool = Field(default=True)
    meta: Optional[dict] = Field(default=None, sa_column=SQLColumn(JSON))
    
    columns: list["Column"] = Relationship(back_populates="report", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    entries: list["Entry"] = Relationship(back_populates="report", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class Column(SQLModel, table=True):
    __tablename__ = "columns"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    report_id: int = Field(foreign_key="reports.id", index=True)
    key_path: str  # e.g., "entry.run_link_info.title" or "values[attribute.name=applicant].value"
    label: str
    type: str  # string|number|boolean|datetime|date|time|array
    format: Optional[str] = None  # currency, percent, date_format, text_case, etc.
    order: int = Field(default=0)
    width: Optional[int] = None
    pinned: Optional[str] = None  # null or 'left' or 'right'
    hidden: bool = Field(default=False)
    filterable: bool = Field(default=True)
    single_value: bool = Field(default=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    report: Report = Relationship(back_populates="columns")


class Entry(SQLModel, table=True):
    __tablename__ = "entries"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    report_id: int = Field(foreign_key="reports.id", index=True)
    source_id: str = Field(index=True)  # original id from data.jsonl
    entry_json: dict = Field(sa_column=SQLColumn(JSON))
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    report: Report = Relationship(back_populates="entries")


class PinnedRow(SQLModel, table=True):
    __tablename__ = "pinned_rows"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    report_id: int = Field(foreign_key="reports.id", index=True)
    entry_id: int = Field(foreign_key="entries.id", index=True)
    pinned_order: int = Field(default=0)
    created_at: datetime = Field(default_factory=datetime.utcnow)

