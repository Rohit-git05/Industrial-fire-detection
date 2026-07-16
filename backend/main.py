import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from utils.crypto import hash_password

from database.connection import engine, Base, SessionLocal
from database import models, crud
from api import auth, camera, detection, analytics, alerts, settings, reports, logs, users

# 1. Setup logging to file and console
backend_dir = os.path.dirname(os.path.abspath(__file__))
logs_dir = os.path.join(backend_dir, "logs")
os.makedirs(logs_dir, exist_ok=True)
log_filepath = os.path.join(logs_dir, "system.log")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.FileHandler(log_filepath),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("SystemMain")

# 2. Initialize Database tables
Base.metadata.create_all(bind=engine)
logger.info("Database tables initialized successfully.")

# Seed default admin user and default settings if they do not exist
db = SessionLocal()
try:
    # Seed Settings
    crud.get_settings(db)
    
    # Seed Admin User
    admin_exists = db.query(models.User).filter(models.User.username == "admin").first()
    if not admin_exists:
        admin_user = models.User(
            username="admin",
            email="admin@industrial-safety.com",
            password_hash=hash_password("admin123"),
            role="admin",
            is_active=True
        )
        db.add(admin_user)
        db.commit()
        logger.info("Default Admin user created (username: admin, password: admin123).")
        
    # Seed default cameras if none exist
    total_cameras = db.query(models.Camera).count()
    if total_cameras == 0:
        cam1 = models.Camera(
            name="Main Warehouse (Simulated)",
            source_type="video",
            source_url="mock",
            is_active=True,
            fps_limit=30
        )
        cam2 = models.Camera(
            name="Control Room (Webcam)",
            source_type="webcam",
            source_url="0",
            is_active=True,
            fps_limit=30
        )
        db.add(cam1)
        db.add(cam2)
        db.commit()
        logger.info("Default simulated and webcam camera seeds created.")
finally:
    db.close()

# 3. Initialize FastAPI App
app = FastAPI(
    title="Industrial Fire & Smoke Detection System API",
    description="Real-time industrial surveillance AI pipeline endpoints.",
    version="1.0.0"
)

# 4. CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 5. Mount Static Directories for alerts screenshots and video clips
screenshots_dir = os.path.join(backend_dir, "screenshots")
videos_dir = os.path.join(backend_dir, "videos")
os.makedirs(screenshots_dir, exist_ok=True)
os.makedirs(videos_dir, exist_ok=True)

app.mount("/screenshots", StaticFiles(directory=screenshots_dir), name="screenshots")
app.mount("/videos", StaticFiles(directory=videos_dir), name="videos")

# 6. Include API Routers
app.include_router(auth.router)
app.include_router(camera.router)
app.include_router(detection.router)
app.include_router(analytics.router)
app.include_router(alerts.router)
app.include_router(settings.router)
app.include_router(reports.router)
app.include_router(logs.router)
app.include_router(users.router)

@app.get("/health")
def health_check():
    """
    Health check endpoint for container and deployment monitors.
    """
    import torch
    return {
        "status": "healthy",
        "gpu_available": torch.cuda.is_available(),
        "device": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU",
        "active_streams": list(models.Camera.is_active == True) # simple health stats
    }
