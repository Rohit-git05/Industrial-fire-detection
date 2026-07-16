from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from database import connection, crud, models, schemas
from utils.auth import get_admin_user

router = APIRouter(prefix="/api/users", tags=["Users Management"])

@router.get("", response_model=List[schemas.UserResponse])
def read_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    return crud.get_users(db, skip=skip, limit=limit)

@router.put("/{user_id}/role", response_model=schemas.UserResponse)
def update_user_role(
    user_id: int,
    role: str,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    if role not in ["admin", "operator", "viewer"]:
        raise HTTPException(status_code=400, detail="Invalid role value")
        
    db_user = crud.get_user(db, user_id=user_id)
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Prevent self-demotion
    if db_user.username == current_user.username:
        raise HTTPException(status_code=400, detail="Admin cannot change their own role")
        
    return crud.update_user_role(db, user_id=user_id, role=role)

@router.delete("/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    db_user = crud.get_user(db, user_id=user_id)
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if db_user.username == current_user.username:
        raise HTTPException(status_code=400, detail="Admin cannot delete their own account")
        
    success = crud.delete_user(db, user_id=user_id)
    return {"message": "User successfully deleted" if success else "Failed to delete user"}
