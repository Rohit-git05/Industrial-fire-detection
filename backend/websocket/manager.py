import os
import cv2
import base64
import time
import asyncio
import threading
from typing import Dict, List, Set
from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
import numpy as np

from database import crud, schemas, connection
from detectors.yolo_detector import UnifiedDetector

# Global Detector instance (shared to save memory and handle GPU threads safely)
detector_instance = None

def get_detector(use_gpu=True):
    global detector_instance
    if detector_instance is None:
        detector_instance = UnifiedDetector(use_gpu=use_gpu)
    return detector_instance

class CameraStreamWorker:
    def __init__(self, camera_id: int, source_url: str, db_session_factory):
        self.camera_id = camera_id
        # Convert source_url to int if it represents a webcam index (e.g. "0")
        try:
            self.source_url = int(source_url)
        except ValueError:
            self.source_url = source_url
            
        self.db_session_factory = db_session_factory
        
        self.active_connections: Set[WebSocket] = set()
        self.is_running = False
        self.is_paused = False
        self.thread = None
        self.cap = None
        self.record_out = None
        self.recording_file_path = None
        self.is_mock = False
        
        # Paths for assets
        self.backend_dir = os.path.dirname(os.path.dirname(__file__))
        self.screenshots_dir = os.path.join(self.backend_dir, "screenshots")
        self.videos_dir = os.path.join(self.backend_dir, "videos")
        os.makedirs(self.screenshots_dir, exist_ok=True)
        os.makedirs(self.videos_dir, exist_ok=True)
        
        # Throttling alerts
        self.last_alert_time = 0
        self.alert_cooldown = 10.0  # seconds between database logs/snapshots for continuous alerts
        self.alert_active = False
        self.alert_start_time = 0

    def add_connection(self, websocket: WebSocket):
        self.active_connections.add(websocket)

    def remove_connection(self, websocket: WebSocket) -> bool:
        """Returns True if no connections are left."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        return len(self.active_connections) == 0

    def start(self):
        if not self.is_running:
            self.is_running = True
            self.is_paused = False
            self.thread = threading.Thread(target=self._run_loop, daemon=True)
            self.thread.start()

    def pause(self):
        self.is_paused = True

    def resume(self):
        self.is_paused = False

    def stop(self):
        self.is_running = False
        if self.thread:
            self.thread.join(timeout=2.0)
        self._cleanup()

    def _cleanup(self):
        if self.cap:
            self.cap.release()
            self.cap = None
        if self.record_out:
            self.record_out.release()
            self.record_out = None
        self._stop_recording()

    def _start_recording(self, frame_size, fps):
        if not self.record_out:
            filename = f"cam_{self.camera_id}_{int(time.time())}.mp4"
            self.recording_file_path = os.path.join(self.videos_dir, filename)
            fourcc = cv2.VideoWriter_fourcc(*'mp4v')
            self.record_out = cv2.VideoWriter(self.recording_file_path, fourcc, fps, frame_size)

    def _stop_recording(self):
        if self.record_out:
            self.record_out.release()
            self.record_out = None
        return self.recording_file_path

    def _generate_mock_frame(self, frame_idx):
        # Create dark gray metallic background
        frame = np.ones((480, 640, 3), dtype=np.uint8) * 15
        
        # Draw grid pattern
        for y in range(0, 480, 40):
            cv2.line(frame, (0, y), (640, y), (25, 25, 25), 1)
        for x in range(0, 640, 40):
            cv2.line(frame, (x, 0), (x, 480), (25, 25, 25), 1)
            
        # Draw storage tanks
        cv2.rectangle(frame, (60, 120), (180, 360), (45, 45, 45), -1)
        cv2.rectangle(frame, (60, 120), (180, 360), (90, 90, 90), 2)
        cv2.putText(frame, "LIQUID TANK A", (70, 150), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1)
        
        # Pipelines
        cv2.line(frame, (180, 240), (440, 240), (70, 50, 50), 10)
        cv2.line(frame, (440, 240), (440, 380), (70, 50, 50), 10)
        
        # Boiler area
        cv2.rectangle(frame, (400, 80), (580, 220), (35, 35, 45), -1)
        cv2.rectangle(frame, (400, 80), (580, 220), (70, 70, 90), 2)
        cv2.putText(frame, "FURNACE #3", (420, 110), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1)
        
        # Text status layout
        time_str = time.strftime("%Y-%m-%d %H:%M:%S")
        cv2.putText(frame, f"FEED: IND-SIM-CAM-{self.camera_id} | {time_str}", (20, 450), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 200, 0), 1)
        
        # Hazard simulation loop (30 second cycle)
        cycle_sec = int(time.time()) % 30
        
        # From sec 8 to 16: smoke only
        if 8 <= cycle_sec < 16:
            # Draw gray smoke cloud in Boiler Area
            smoke_center = (490, 150)
            overlay = frame.copy()
            # Draw overlapping circles with opacity
            for r in [25, 40, 55]:
                cv2.circle(overlay, smoke_center, r, (120, 120, 120), -1)
            cv2.addWeighted(overlay, 0.4, frame, 0.6, 0, frame)
            cv2.putText(frame, "SMOKE ACCUMULATION DETECTED", (420, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (100, 100, 255), 1)
            
        # From sec 16 to 26: fire and smoke
        elif 16 <= cycle_sec < 26:
            # Draw smoke cloud
            smoke_center = (490, 150)
            overlay = frame.copy()
            for r in [30, 50, 70]:
                cv2.circle(overlay, smoke_center, r, (110, 110, 110), -1)
            cv2.addWeighted(overlay, 0.35, frame, 0.65, 0, frame)
            
            # Draw flame in the center
            flicker = int(np.sin(frame_idx * 0.4) * 4)
            cv2.circle(frame, (490, 160), 20 + flicker, (0, 0, 255), -1)      # Red outer
            cv2.circle(frame, (490, 163), 12 + flicker // 2, (0, 120, 255), -1) # Orange mid
            cv2.circle(frame, (490, 165), 6, (0, 255, 255), -1)                 # Yellow inner
            cv2.putText(frame, "FLAME ANOMALY WARNING", (420, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 255), 1)
            
        return frame

    def _run_loop(self):
        # Open database session
        db: Session = self.db_session_factory()
        
        # Get settings
        sys_settings = crud.get_settings(db)
        camera_meta = crud.get_camera(db, self.camera_id)
        camera_name = camera_meta.name if camera_meta else f"Camera {self.camera_id}"
        
        # Load detector
        detector = get_detector(use_gpu=sys_settings.use_gpu)
        
        print(f"Starting stream worker for Camera {self.camera_id} from source {self.source_url}")
        
        self.is_mock = (self.source_url == "mock")
        
        if not self.is_mock:
            self.cap = cv2.VideoCapture(self.source_url)
            if not self.cap.isOpened():
                print(f"Warning: Could not open source {self.source_url}. Falling back to Simulator Stream.")
                self.is_mock = True

        fps_limit = camera_meta.fps_limit if camera_meta else sys_settings.fps_limit
        delay = 1.0 / fps_limit
        
        frame_width = 640
        frame_height = 480
        if not self.is_mock and self.cap:
            frame_width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 640
            frame_height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 480
        
        # Start recording if enabled by default
        if sys_settings.enable_recording:
            self._start_recording((frame_width, frame_height), fps_limit)
            
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        
        frame_idx = 0
        
        while self.is_running:
            start_time = time.time()
            
            if self.is_paused:
                time.sleep(0.1)
                continue
            
            if self.is_mock:
                frame = self._generate_mock_frame(frame_idx)
            else:
                ret, frame = self.cap.read()
                if not ret:
                    # Video file ended or stream disconnected, try to reconnect / loop if video
                    if isinstance(self.source_url, str) and self.source_url.endswith(('.mp4', '.avi', '.mov')):
                        self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        continue
                    else:
                        print(f"Camera {self.camera_id} read failed, waiting to reconnect...")
                        time.sleep(2.0)
                        self.cap.release()
                        self.cap = cv2.VideoCapture(self.source_url)
                        continue

            # Process frame with detection pipeline
            results = detector.process_frame(frame, sys_settings)
            
            # Save frame to video recorder if active
            if self.record_out:
                self.record_out.write(frame)
                
            # Handle alert logging & snapshot saving
            risk_level = results["risk_level"]
            risk_score = results["risk_score"]
            
            # Identify if active threat exists (risk is warning or higher)
            is_hazard = risk_level in ["WARNING", "DANGER", "CRITICAL"]
            
            if is_hazard:
                current_time = time.time()
                
                if not self.alert_active:
                    self.alert_active = True
                    self.alert_start_time = current_time
                
                # Check cooldown to save alerts in DB and take screenshots
                if (current_time - self.last_alert_time) > self.alert_cooldown:
                    self.last_alert_time = current_time
                    
                    screenshot_name = f"alert_cam_{self.camera_id}_{int(current_time)}.jpg"
                    screenshot_path = os.path.join(self.screenshots_dir, screenshot_name)
                    
                    # Save annotated frame as screenshot if enabled
                    if sys_settings.enable_screenshots:
                        cv2.imwrite(screenshot_path, results["annotated_frame"])
                        relative_screenshot = f"screenshots/{screenshot_name}"
                    else:
                        relative_screenshot = None
                        
                    # Save video clip if active and enabled
                    relative_video = None
                    if sys_settings.enable_recording and self.recording_file_path:
                        relative_video = f"videos/{os.path.basename(self.recording_file_path)}"
                    
                    # Create DB entry
                    max_fire = max([d["confidence"] for d in results["detections"] if d["class"] == "fire"], default=0.0)
                    max_smoke = max([d["confidence"] for d in results["detections"] if d["class"] == "smoke"], default=0.0)
                    
                    alert_schema = schemas.AlertCreate(
                        camera_id=self.camera_id,
                        camera_name=camera_name,
                        fire_confidence=max_fire,
                        smoke_confidence=max_smoke,
                        risk_level=risk_level,
                        risk_score=risk_score,
                        screenshot_path=relative_screenshot,
                        video_path=relative_video,
                        duration=round(current_time - self.alert_start_time, 1)
                    )
                    crud.create_alert(db, alert_schema)
                    
                    # Notify broadcast system
                    loop.run_until_complete(broadcast_alert_notification(self.camera_id, camera_name, risk_level, risk_score))
            else:
                self.alert_active = False

            # Encode processed frame to base64
            _, buffer = cv2.imencode('.jpg', results["annotated_frame"])
            jpg_as_text = base64.b64encode(buffer).decode('utf-8')
            
            # Send payload to WebSocket subscribers
            payload = {
                "frame": f"data:image/jpeg;base64,{jpg_as_text}",
                "metadata": {
                    "fps": round(1.0 / (time.time() - start_time), 1),
                    "inference_time_ms": results["inference_time_ms"],
                    "detections": results["detections"],
                    "risk_score": results["risk_score"],
                    "risk_level": results["risk_level"],
                    "cpu_usage": results["cpu_usage"],
                    "ram_usage": results["ram_usage"],
                    "gpu_usage": results["gpu_usage"]
                }
            }
            
            loop.run_until_complete(self._send_to_sockets(payload))
            
            # Increment index
            frame_idx += 1
            
            # Control frame rate
            elapsed = time.time() - start_time
            sleep_time = max(0, delay - elapsed)
            time.sleep(sleep_time)

        self._cleanup()
        db.close()
        loop.close()
        print(f"Stopped stream worker for Camera {self.camera_id}")

    async def _send_to_sockets(self, payload: dict):
        if not self.active_connections:
            return
        
        # Create send tasks
        tasks = []
        for ws in list(self.active_connections):
            tasks.append(ws.send_json(payload))
            
        if tasks:
            # Shield execution from cancellation
            await asyncio.gather(*tasks, return_exceptions=True)


class ConnectionManager:
    def __init__(self):
        self.workers: Dict[int, CameraStreamWorker] = {}
        # Global notification sockets (e.g. operators dashboard)
        self.alert_sockets: Set[WebSocket] = set()

    def get_db_session(self):
        return connection.SessionLocal()

    async def connect_camera(self, websocket: WebSocket, camera_id: int):
        await websocket.accept()
        db = self.get_db_session()
        
        # Check if camera exists in DB
        camera = crud.get_camera(db, camera_id)
        if not camera:
            await websocket.send_json({"error": "Camera not found"})
            await websocket.close()
            db.close()
            return
            
        source_url = camera.source_url
        db.close()

        # Get or create worker for this camera
        if camera_id not in self.workers:
            self.workers[camera_id] = CameraStreamWorker(
                camera_id=camera_id,
                source_url=source_url,
                db_session_factory=connection.SessionLocal
            )
            
        worker = self.workers[camera_id]
        worker.add_connection(websocket)
        worker.start()

    def disconnect_camera(self, websocket: WebSocket, camera_id: int):
        if camera_id in self.workers:
            worker = self.workers[camera_id]
            is_empty = worker.remove_connection(websocket)
            if is_empty:
                worker.stop()
                del self.workers[camera_id]

    async def connect_alerts(self, websocket: WebSocket):
        await websocket.accept()
        self.alert_sockets.add(websocket)

    def disconnect_alerts(self, websocket: WebSocket):
        if websocket in self.alert_sockets:
            self.alert_sockets.remove(websocket)

    async def broadcast_alert(self, payload: dict):
        tasks = []
        for ws in list(self.alert_sockets):
            tasks.append(ws.send_json(payload))
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    # Actions on streams
    def control_stream(self, camera_id: int, action: str):
        if camera_id in self.workers:
            worker = self.workers[camera_id]
            if action == "pause":
                worker.pause()
            elif action == "resume":
                worker.resume()
            elif action == "stop":
                worker.stop()
                del self.workers[camera_id]
            return True
        return False

# Global instance of ConnectionManager
manager = ConnectionManager()

async def broadcast_alert_notification(camera_id: int, camera_name: str, risk_level: str, risk_score: float):
    payload = {
        "event": "new_alert",
        "camera_id": camera_id,
        "camera_name": camera_name,
        "risk_level": risk_level,
        "risk_score": risk_score,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")
    }
    await manager.broadcast_alert(payload)
