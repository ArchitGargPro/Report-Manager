"""Script to seed users from credentials.json into the database."""
import json
import sys
from sqlmodel import Session, select
from app.db.database import engine, create_db_and_tables
from app.models.models import User
from app.auth.auth import get_password_hash


def seed_users(credentials_file: str = "credentials.json.sample"):
    """Seed users from credentials file."""
    # Create tables first
    create_db_and_tables()
    
    # Load credentials
    try:
        with open(credentials_file, 'r') as f:
            users_data = json.load(f)
    except FileNotFoundError:
        print(f"Error: {credentials_file} not found")
        return False
    
    # Insert users
    with Session(engine) as session:
        for user_data in users_data:
            # Check if user already exists
            existing = session.exec(
                select(User).where(User.uid == user_data['uid'])
            ).first()
            
            if existing:
                print(f"User {user_data['uid']} already exists, skipping...")
                continue
            
            # Create new user
            user = User(
                uid=user_data['uid'],
                name=user_data['name'],
                password_hash=get_password_hash(user_data['password']),
                role=user_data.get('role', 'user')
            )
            session.add(user)
            print(f"Created user: {user_data['uid']} ({user_data['role']})")
        
        session.commit()
    
    print("User seeding complete!")
    return True


if __name__ == "__main__":
    credentials_file = sys.argv[1] if len(sys.argv) > 1 else "credentials.json.sample"
    seed_users(credentials_file)

