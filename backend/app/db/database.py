from sqlmodel import create_engine, SQLModel, Session
from pathlib import Path

DATABASE_URL = "sqlite:///./db.sqlite"

# Create database directory if it doesn't exist
db_path = Path("./db.sqlite")
db_path.parent.mkdir(parents=True, exist_ok=True)

engine = create_engine(DATABASE_URL, echo=False, connect_args={"check_same_thread": False})


def create_db_and_tables():
    """Create all tables in the database."""
    SQLModel.metadata.create_all(engine)


def get_session():
    """Dependency to get database session."""
    with Session(engine) as session:
        yield session

