from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import connection, crud, models, schemas
from utils.auth import get_current_active_user, get_admin_user

router = APIRouter(prefix="/api/settings", tags=["System Settings"])

@router.get("", response_model=schemas.SettingsResponse)
def read_settings(
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """
    Get the current system-wide detection settings.
    """
    return crud.get_settings(db)

@router.put("", response_model=schemas.SettingsResponse)
def update_settings(
    settings_update: schemas.SettingsUpdate,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_admin_user)
):
    """
    Update system configurations (confidence values, processing bounds, alerts webhooks).
    """
    return crud.update_settings(db, settings_update=settings_update)
