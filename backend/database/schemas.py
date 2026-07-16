from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime

# --- User Schemas ---
class UserBase(BaseModel):
    username: str
    email: EmailStr

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResetPassword(BaseModel):
    username: str
    email: str
    new_password: str

class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    username: str

# --- Camera Schemas ---
class CameraBase(BaseModel):
    name: str
    source_type: str  # webcam, ip, rtsp, video
    source_url: str
    fps_limit: int = 30
    is_active: bool = True

class CameraCreate(CameraBase):
    pass

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    source_type: Optional[str] = None
    source_url: Optional[str] = None
    fps_limit: Optional[int] = None
    is_active: Optional[bool] = None

class CameraResponse(CameraBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- Alert Schemas ---
class AlertBase(BaseModel):
    camera_id: int
    camera_name: str
    fire_confidence: float
    smoke_confidence: float
    risk_level: str
    risk_score: float
    screenshot_path: Optional[str] = None
    video_path: Optional[str] = None
    duration: float = 0.0

class AlertCreate(AlertBase):
    pass

class AlertResponse(AlertBase):
    id: int
    timestamp: datetime
    is_acknowledged: bool
    acknowledged_by: Optional[int] = None

    class Config:
        from_attributes = True

# --- Settings Schemas ---
class SettingsBase(BaseModel):
    confidence_threshold: float = 0.5
    iou_threshold: float = 0.45
    fps_limit: int = 30
    resolution_width: int = 640
    resolution_height: int = 640
    use_gpu: bool = True
    enable_recording: bool = True
    enable_screenshots: bool = True
    notification_channels: str = "[]"
    telegram_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    webhook_url: Optional[str] = None
    email_recipient: Optional[str] = None

class SettingsUpdate(BaseModel):
    confidence_threshold: Optional[float] = None
    iou_threshold: Optional[float] = None
    fps_limit: Optional[int] = None
    resolution_width: Optional[int] = None
    resolution_height: Optional[int] = None
    use_gpu: Optional[bool] = None
    enable_recording: Optional[bool] = None
    enable_screenshots: Optional[bool] = None
    notification_channels: Optional[str] = None
    telegram_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    webhook_url: Optional[str] = None
    email_recipient: Optional[str] = None

class SettingsResponse(SettingsBase):
    id: int

    class Config:
        from_attributes = True

# --- Dashboard & Telemetry Schemas ---
class DashboardStats(BaseModel):
    live_cameras: int
    today_alerts: int
    danger_count: int
    warning_count: int
    safe_count: int
    avg_risk: float
    gpu_status: str
    cpu_usage: float
    ram_usage: float
    fps: float
    inference_time: float
