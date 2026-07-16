from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from database import crud, schemas, connection, models
from utils.auth import get_current_active_user, get_operator_user, get_admin_user

router = APIRouter(prefix="/api/cameras", tags=["Cameras"])

@router.get("", response_model=List[schemas.CameraResponse])
def read_cameras(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    return crud.get_cameras(db, skip=skip, limit=limit)

@router.get("/{camera_id}", response_model=schemas.CameraResponse)
def read_camera(
    camera_id: int, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    db_camera = crud.get_camera(db, camera_id=camera_id)
    if db_camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return db_camera

@router.post("", response_model=schemas.CameraResponse, status_code=status.HTTP_201_CREATED)
def create_camera(
    camera: schemas.CameraCreate, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_operator_user)
):
    return crud.create_camera(db=db, camera=camera)

@router.put("/{camera_id}", response_model=schemas.CameraResponse)
def update_camera(
    camera_id: int, 
    camera_update: schemas.CameraUpdate, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_operator_user)
):
    db_camera = crud.update_camera(db=db, camera_id=camera_id, camera_update=camera_update)
    if db_camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return db_camera

@router.delete("/{camera_id}")
def delete_camera(
    camera_id: int, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    success = crud.delete_camera(db=db, camera_id=camera_id)
    if not success:
        raise HTTPException(status_code=404, detail="Camera not found")
    return {"message": "Camera successfully deleted"}
