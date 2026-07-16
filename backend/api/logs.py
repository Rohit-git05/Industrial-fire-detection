from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
import os

from database import connection, models
from utils.auth import get_admin_user

router = APIRouter(prefix="/api/logs", tags=["System Audit Logs"])

@router.get("")
def read_system_logs(
    lines: int = Query(100, description="Number of tail lines to retrieve"),
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    """
    Read the latest system execution logs from files.
    """
    backend_dir = os.path.dirname(os.path.dirname(__file__))
    log_file = os.path.join(backend_dir, "logs", "system.log")
    
    if not os.path.exists(log_file):
        return {"logs": [], "message": "Log file not found yet. Execute some operations first."}
        
    try:
        with open(log_file, "r") as f:
            all_lines = f.readlines()
            tail_lines = all_lines[-lines:]
            # Clean newline characters
            cleaned_lines = [l.strip() for l in tail_lines]
            return {"logs": cleaned_lines, "count": len(cleaned_lines)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read logs: {e}")
