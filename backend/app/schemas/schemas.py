from datetime import datetime
from typing import Optional, Any, List, Dict
from pydantic import BaseModel, Field


# Auth Schemas
class LoginRequest(BaseModel):
    uid: str
    password: str


class UserResponse(BaseModel):
    id: int
    uid: str
    name: str
    role: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserCreate(BaseModel):
    uid: str
    name: str
    password: str
    role: str = "user"


# Column Schemas (must be before Report schemas that reference them)
class FilterUIMetadata(BaseModel):
    ops: List[str]
    min: Optional[float] = None
    max: Optional[float] = None
    suggestions: Optional[List[str]] = None


class ColumnCreate(BaseModel):
    key_path: str
    label: str
    type: str  # string|number|boolean|datetime|array
    format: Optional[str] = None
    order: int = 0
    width: Optional[int] = None
    pinned: Optional[str] = None
    hidden: bool = False
    filterable: bool = True
    single_value: bool = True


class ColumnUpdate(BaseModel):
    label: Optional[str] = None
    type: Optional[str] = None
    format: Optional[str] = None
    order: Optional[int] = None
    width: Optional[int] = None
    pinned: Optional[str] = None
    hidden: Optional[bool] = None
    filterable: Optional[bool] = None
    single_value: Optional[bool] = None


class ColumnResponse(BaseModel):
    id: int
    report_id: int
    key_path: str
    label: str
    type: str
    format: Optional[str] = None
    order: int
    width: Optional[int] = None
    pinned: Optional[str] = None
    hidden: bool
    filterable: bool
    single_value: bool
    filter_ui: Optional[FilterUIMetadata] = None


# Report Schemas
class ReportCreate(BaseModel):
    name: str
    description: Optional[str] = None
    public: bool = True
    meta: Optional[Dict[str, Any]] = None


class ReportUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    public: Optional[bool] = None
    meta: Optional[Dict[str, Any]] = None


class ReportListResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    preview_columns: List[str] = []
    entry_count: int = 0


class ReportResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    owner_id: Optional[int] = None
    public: bool
    meta: Optional[Dict[str, Any]] = None
    columns: List[ColumnResponse] = []


# Entry Schemas
class EntryCreate(BaseModel):
    source_id: str
    entry_json: Dict[str, Any]


class EntryResponse(BaseModel):
    id: int
    source_id: str
    cell_value_map: Dict[str, Any]
    entry_json: Dict[str, Any]


class FilterParam(BaseModel):
    key: str
    op: str  # eq|ne|lt|gt|lte|gte|in|contains
    value: Any


class PaginationMeta(BaseModel):
    page: int
    per_page: int
    total: int


class EntriesResponse(BaseModel):
    data: List[EntryResponse]
    meta: PaginationMeta


class PaginatedResponse(BaseModel):
    data: List[Any]
    meta: PaginationMeta

