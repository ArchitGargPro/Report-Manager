"""Authentication API routes."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from app.db.database import get_session
from app.models.models import User
from app.schemas.schemas import LoginRequest, TokenResponse, UserCreate, UserResponse
from app.auth.auth import verify_password, create_access_token, get_password_hash, get_current_admin_user

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, session: Session = Depends(get_session)):
    """Authenticate a user and return an access token."""
    # Find user by uid
    statement = select(User).where(User.uid == login_data.uid)
    user = session.exec(statement).first()
    
    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect uid or password",
        )
    
    # Create access token (sub must be a string per JWT spec)
    access_token = create_access_token(data={"sub": str(user.id)})
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user.id,
            uid=user.uid,
            name=user.name,
            role=user.role,
            created_at=user.created_at
        )
    )


@router.post("/register", response_model=UserResponse)
def register(
    user_data: UserCreate,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin_user)
):
    """Register a new user (admin only)."""
    # Check if user already exists
    existing = session.exec(select(User).where(User.uid == user_data.uid)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this uid already exists"
        )
    
    # Create new user
    user = User(
        uid=user_data.uid,
        name=user_data.name,
        password_hash=get_password_hash(user_data.password),
        role=user_data.role
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    
    return UserResponse(
        id=user.id,
        uid=user.uid,
        name=user.name,
        role=user.role,
        created_at=user.created_at
    )

