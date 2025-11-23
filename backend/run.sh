#!/bin/bash
# Backend run script

# Activate virtual environment if it exists
if [ -d "venv" ]; then
    source venv/bin/activate
fi

# Run the FastAPI server
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

