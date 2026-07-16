from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta

from database import crud, schemas, connection
from utils.auth import create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
from utils.crypto import hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/signup", response_model=schemas.UserResponse)
def signup(user: schemas.UserCreate, db: Session = Depends(connection.get_db)):
    db_user = crud.get_user_by_username(db, username=user.username)
    if db_user:
        raise HTTPException(
            status_code=400,
            detail="Username already registered"
        )
    db_email = crud.get_user_by_email(db, email=user.email)
    if db_email:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )
    return crud.create_user(db=db, user=user)

@router.post("/login", response_model=schemas.Token)
def login(user_credentials: schemas.UserLogin, db: Session = Depends(connection.get_db)):
    user = crud.get_user_by_username(db, username=user_credentials.username)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    if not verify_password(user_credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    if not user.is_active:
        raise HTTPException(
            status_code=400,
            detail="User account is deactivated"
        )
        
    access_token = create_access_token(
        data={"sub": user.username}
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role,
        "username": user.username
    }

@router.post("/forgot-password")
def forgot_password(req: schemas.UserResetPassword, db: Session = Depends(connection.get_db)):
    user = crud.get_user_by_username(db, username=req.username)
    if not user or user.email != req.email:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User details do not match"
        )
        
    # Reset password
    user.password_hash = hash_password(req.new_password)
    db.commit()
    return {"message": "Password successfully updated."}
