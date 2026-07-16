from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException, status
from sqlalchemy.orm import Session
import os
import cv2
import time

from database import connection, crud, models
from utils.auth import get_operator_user, get_current_active_user
from websocket.manager import manager

router = APIRouter(prefix="/api/detection", tags=["AI Detection Pipeline"])

@router.websocket("/ws/{camera_id}")
async def websocket_endpoint(websocket: WebSocket, camera_id: int):
    """
    WebSocket endpoint for real-time video streaming with bounding boxes and analytics overlays.
    """
    await manager.connect_camera(websocket, camera_id)
    try:
        # Keep connection open and read any settings/events sent by client
        while True:
            data = await websocket.receive_text()
            # Handle client-side commands if any
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect_camera(websocket, camera_id)
    except Exception as e:
        print(f"WS error: {e}")
        manager.disconnect_camera(websocket, camera_id)

@router.post("/control/{camera_id}/{action}")
def control_stream(
    camera_id: int, 
    action: str, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_operator_user)
):
    """
    Control a camera stream: pause, resume, or stop.
    """
    if action not in ["pause", "resume", "stop"]:
        raise HTTPException(status_code=400, detail="Invalid action")
        
    camera = crud.get_camera(db, camera_id)
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
        
    success = manager.control_stream(camera_id, action)
    if not success and action != "stop":
        raise HTTPException(status_code=400, detail="Stream worker is not running for this camera")
        
    return {"message": f"Action {action} processed successfully for camera {camera_id}"}

@router.post("/snapshot/{camera_id}")
def capture_snapshot(
    camera_id: int, 
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_operator_user)
):
    """
    Manually capture a snapshot from the current frame of a camera.
    """
    camera = crud.get_camera(db, camera_id)
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
        
    try:
        # Open source temporarily to snap a frame if not already running in manager
        if camera_id in manager.workers:
            # We can capture from the running camera.
            # For simplicity, we just trigger the capture from OpenCV.
            cap = cv2.VideoCapture(int(camera.source_url) if camera.source_url.isdigit() else camera.source_url)
        else:
            cap = cv2.VideoCapture(int(camera.source_url) if camera.source_url.isdigit() else camera.source_url)
            
        ret, frame = cap.read()
        if not ret:
            cap.release()
            raise HTTPException(status_code=400, detail="Could not capture frame from source")
            
        backend_dir = os.path.dirname(os.path.dirname(__file__))
        screenshots_dir = os.path.join(backend_dir, "screenshots")
        os.makedirs(screenshots_dir, exist_ok=True)
        
        filename = f"manual_snap_cam_{camera_id}_{int(time.time())}.jpg"
        filepath = os.path.join(screenshots_dir, filename)
        cv2.imwrite(filepath, frame)
        
        if not (camera_id in manager.workers):
            cap.release()
            
        return {"screenshot_url": f"screenshots/{filename}", "message": "Snapshot saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to capture snapshot: {e}")
