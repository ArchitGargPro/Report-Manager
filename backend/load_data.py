"""Script to load data from data.jsonl into the database."""
import sys
from sqlmodel import Session
from app.db.database import engine, create_db_and_tables
from app.data_loader import import_data


def main():
    """Load data from JSONL file."""
    if len(sys.argv) < 2:
        print("Usage: python load_data.py <path_to_jsonl>")
        sys.exit(1)
    
    jsonl_path = sys.argv[1]
    
    # Create tables
    create_db_and_tables()
    
    # Import data
    with Session(engine) as session:
        print(f"Importing data from {jsonl_path}...")
        result = import_data(session, jsonl_path, owner_id=1)  # Assume admin user with id=1
        
        if result['success']:
            print(f"\nImport successful!")
            print(f"  Reports created: {result['reports_created']}")
            print(f"  Entries created: {result['entries_created']}")
            print(f"  Total entries: {result['total_entries']}")
            print(f"  Groups: {', '.join(result['groups'])}")
        else:
            print(f"\nImport failed: {result.get('error', 'Unknown error')}")


if __name__ == "__main__":
    main()

