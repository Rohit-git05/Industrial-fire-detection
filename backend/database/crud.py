from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, date
from . import models, schemas
from utils.crypto import hash_password

# --- User CRUD ---
def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_username(db: Session, username: str):
    return db.query(models.User).filter(models.User.username == username).first()

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def get_users(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.User).offset(skip).limit(limit).all()

def create_user(db: Session, user: schemas.UserCreate):
    hashed_password = hash_password(user.password)

    # The first user gets Admin role, others get Viewer
    total_users = db.query(models.User).count()
    role = "admin" if total_users == 0 else "viewer"
    
    db_user = models.User(
        username=user.username,
        email=user.email,
        password_hash=hashed_password,
        role=role
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def update_user_role(db: Session, user_id: int, role: str):
    db_user = get_user(db, user_id)
    if db_user:
        db_user.role = role
        db.commit()
        db.refresh(db_user)
    return db_user

def delete_user(db: Session, user_id: int):
    db_user = get_user(db, user_id)
    if db_user:
        db.delete(db_user)
        db.commit()
        return True
    return False

# --- Camera CRUD ---
def get_camera(db: Session, camera_id: int):
    return db.query(models.Camera).filter(models.Camera.id == camera_id).first()

def get_cameras(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Camera).offset(skip).limit(limit).all()

def create_camera(db: Session, camera: schemas.CameraCreate):
    db_camera = models.Camera(**camera.model_dump())
    db.add(db_camera)
    db.commit()
    db.refresh(db_camera)
    return db_camera

def update_camera(db: Session, camera_id: int, camera_update: schemas.CameraUpdate):
    db_camera = get_camera(db, camera_id)
    if not db_camera:
        return None
    for key, value in camera_update.model_dump(exclude_unset=True).items():
        setattr(db_camera, key, value)
    db.commit()
    db.refresh(db_camera)
    return db_camera

def delete_camera(db: Session, camera_id: int):
    db_camera = get_camera(db, camera_id)
    if db_camera:
        db.delete(db_camera)
        db.commit()
        return True
    return False

# --- Alert CRUD ---
def get_alerts(db: Session, skip: int = 0, limit: int = 100, risk_level: str = None, acknowledged: bool = None):
    query = db.query(models.Alert)
    if risk_level:
        query = query.filter(models.Alert.risk_level == risk_level)
    if acknowledged is not None:
        query = query.filter(models.Alert.is_acknowledged == acknowledged)
    return query.order_by(models.Alert.timestamp.desc()).offset(skip).limit(limit).all()

def get_alert(db: Session, alert_id: int):
    return db.query(models.Alert).filter(models.Alert.id == alert_id).first()

def create_alert(db: Session, alert: schemas.AlertCreate):
    db_alert = models.Alert(**alert.model_dump())
    db.add(db_alert)
    db.commit()
    db.refresh(db_alert)
    return db_alert

def acknowledge_alert(db: Session, alert_id: int, user_id: int):
    db_alert = get_alert(db, alert_id)
    if db_alert:
        db_alert.is_acknowledged = True
        db_alert.acknowledged_by = user_id
        db.commit()
        db.refresh(db_alert)
    return db_alert

def get_alert_stats(db: Session):
    today = date.today()
    start_of_day = datetime(today.year, today.month, today.day, 0, 0, 0)
    
    total_cameras = db.query(models.Camera).filter(models.Camera.is_active == True).count()
    today_alerts = db.query(models.Alert).filter(models.Alert.timestamp >= start_of_day).count()
    
    danger_count = db.query(models.Alert).filter(
        models.Alert.timestamp >= start_of_day, 
        models.Alert.risk_level == "DANGER"
    ).count()
    
    warning_count = db.query(models.Alert).filter(
        models.Alert.timestamp >= start_of_day, 
        models.Alert.risk_level == "WARNING"
    ).count()
    
    safe_alerts = db.query(models.Alert).filter(
        models.Alert.timestamp >= start_of_day, 
        models.Alert.risk_level == "SAFE"
    ).count()
    
    avg_risk = db.query(func.avg(models.Alert.risk_score)).filter(
        models.Alert.timestamp >= start_of_day
    ).scalar() or 0.0
    
    return {
        "live_cameras": total_cameras,
        "today_alerts": today_alerts,
        "danger_count": danger_count,
        "warning_count": warning_count,
        "safe_count": safe_alerts,
        "avg_risk": float(avg_risk)
    }

# --- Settings CRUD ---
def get_settings(db: Session):
    settings = db.query(models.Settings).first()
    if not settings:
        # Create default settings
        settings = models.Settings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings

def update_settings(db: Session, settings_update: schemas.SettingsUpdate):
    settings = get_settings(db)
    for key, value in settings_update.model_dump(exclude_unset=True).items():
        setattr(settings, key, value)
    db.commit()
    db.refresh(settings)
    return settings
