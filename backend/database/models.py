from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from .connection import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="viewer", nullable=False)  # admin, operator, viewer
    is_active = Column(Boolean, default=True)

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    source_type = Column(String, nullable=False)  # webcam, ip, rtsp, video
    source_url = Column(String, nullable=False)   # e.g., "0", "rtsp://...", "path/to/video.mp4"
    is_active = Column(Boolean, default=True)
    fps_limit = Column(Integer, default=30)
    created_at = Column(DateTime, default=datetime.utcnow)

    alerts = relationship("Alert", back_populates="camera", cascade="all, delete-orphan")

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=False)
    camera_name = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    fire_confidence = Column(Float, default=0.0)
    smoke_confidence = Column(Float, default=0.0)
    risk_level = Column(String, nullable=False)  # SAFE, CAUTION, WARNING, DANGER, CRITICAL
    risk_score = Column(Float, default=0.0)      # 0 to 100
    screenshot_path = Column(String, nullable=True)
    video_path = Column(String, nullable=True)
    duration = Column(Float, default=0.0)        # seconds active
    is_acknowledged = Column(Boolean, default=False)
    acknowledged_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    camera = relationship("Camera", back_populates="alerts")

class Settings(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True)
    confidence_threshold = Column(Float, default=0.5)
    iou_threshold = Column(Float, default=0.45)
    fps_limit = Column(Integer, default=30)
    resolution_width = Column(Integer, default=640)
    resolution_height = Column(Integer, default=640)
    use_gpu = Column(Boolean, default=True)
    enable_recording = Column(Boolean, default=True)
    enable_screenshots = Column(Boolean, default=True)
    notification_channels = Column(String, default="[]")  # JSON list: ["email", "telegram", "webhook"]
    telegram_token = Column(String, nullable=True)
    telegram_chat_id = Column(String, nullable=True)
    webhook_url = Column(String, nullable=True)
    email_recipient = Column(String, nullable=True)
