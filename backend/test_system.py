import os
import sys
import pytest
import numpy as np
# Add backend dir to path for imports

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from database import models, schemas, connection
from utils.auth import create_access_token, SECRET_KEY, ALGORITHM
from jose import jwt
from detectors.fire_detector import FireDetector
from detectors.smoke_detector import SmokeDetector
from detectors.yolo_detector import UnifiedDetector
from utils.crypto import hash_password, verify_password

def test_password_hashing():
    password = "secret_operator_pass"
    hashed = hash_password(password)
    assert verify_password(password, hashed)
    assert not verify_password("wrong_pass", hashed)

def test_jwt_tokens():
    payload = {"sub": "safety_engineer"}
    token = create_access_token(payload)
    decoded = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    assert decoded["sub"] == "safety_engineer"

def test_fire_detector_positive():
    detector = FireDetector(min_area=5)
    
    # Create a frame with a solid orange-red square (fire color bounds in BGR: Red has high R, low B/G)
    # BGR format: Red is (0, 0, 255)
    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    frame[30:70, 30:70] = (0, 120, 255) # Orange-red color
    
    # Run detector
    detections, mask = detector.detect(frame, conf_threshold=0.1)
    
    # Check that mask detected active pixels and we got a fire bounding box
    assert np.sum(mask > 0) > 0
    assert len(detections) > 0
    assert detections[0]["confidence"] > 0.0
    assert detections[0]["temperature_c"] > 300

def test_smoke_detector_structure():
    detector = SmokeDetector(min_area=5)
    
    # Smoke needs motion, so we create a sequence of frames
    # Base black frame
    frame1 = np.zeros((100, 100, 3), dtype=np.uint8)
    
    # Frame 2 with light gray cloud (smoke color)
    frame2 = np.zeros((100, 100, 3), dtype=np.uint8)
    frame2[20:60, 20:60] = (180, 180, 180) # Gray color
    
    # First apply frame1 to initialize MOG2 background subtractor
    detector.detect(frame1, conf_threshold=0.1)
    
    # Apply frame 2 to trigger motion differencing
    detections, mask = detector.detect(frame2, conf_threshold=0.1)
    
    # MOG2 needs multiple frames to segment completely, but this validates the execution pipeline doesn't throw errors
    assert mask is not None
    assert isinstance(detections, list)

def test_database_session():
    # Create tables first
    connection.Base.metadata.create_all(bind=connection.engine)
    # Test connection and model creation
    db = connection.SessionLocal()
    try:
        # Check settings
        settings = db.query(models.Settings).first()
        if not settings:
            settings = models.Settings()
            db.add(settings)
            db.commit()
        assert settings.confidence_threshold == 0.5
    finally:
        db.close()
