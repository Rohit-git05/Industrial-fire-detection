import os
import time
import cv2
import torch
import numpy as np
from ultralytics import YOLO

from .fire_detector import FireDetector
from .smoke_detector import SmokeDetector

class UnifiedDetector:
    def __init__(self, weights_path=None, use_gpu=True):
        self.use_gpu = use_gpu and torch.cuda.is_available()
        self.device = "0" if self.use_gpu else "cpu"
        
        # Determine weights path. Use yolov8n.pt in weights folder
        if not weights_path:
            weights_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "weights")
            os.makedirs(weights_dir, exist_ok=True)
            self.weights_path = os.path.join(weights_dir, "yolov8n.pt")
        else:
            self.weights_path = weights_path

        # Load YOLO model
        try:
            print(f"Loading YOLOv8 model on device: {self.device}...")
            # If the weights file doesn't exist, ultralytics will download it to this path automatically
            self.yolo_model = YOLO(self.weights_path)
            self.yolo_model.to(self.device)
            self.yolo_available = True
            print("YOLOv8 loaded successfully.")
        except Exception as e:
            print(f"Warning: Failed to load YOLO model: {e}. Running in CV-only fallback mode.")
            self.yolo_available = False
            self.yolo_model = None

        # Initialize CV detectors
        self.fire_detector = FireDetector()
        self.smoke_detector = SmokeDetector()

    def process_frame(self, frame, settings):
        """
        Runs the full detection pipeline: YOLOv8 (for persons/assets) + CV fire/smoke detectors.
        """
        start_time = time.time()
        
        conf_thresh = settings.confidence_threshold
        iou_thresh = settings.iou_threshold
        resolution = (settings.resolution_width, settings.resolution_height)
        
        # Resize frame for processing
        process_frame = cv2.resize(frame, resolution)
        h_orig, w_orig = frame.shape[:2]
        h_proc, w_proc = process_frame.shape[:2]
        
        # Scaling factors
        x_scale = w_orig / w_proc
        y_scale = h_orig / h_proc
        
        detections = []
        persons_detected = []
        
        # 1. Run YOLOv8 for Person Detection (Class 0 in COCO)
        yolo_time = 0
        if self.yolo_available and self.yolo_model:
            try:
                yolo_start = time.time()
                # Run inference
                results = self.yolo_model(process_frame, conf=conf_thresh, iou=iou_thresh, verbose=False)
                yolo_time = (time.time() - yolo_start) * 1000
                
                for r in results:
                    boxes = r.boxes
                    for box in boxes:
                        cls_id = int(box.cls[0])
                        conf = float(box.conf[0])
                        
                        # We are interested in 'person' (0) for industrial hazard risk assessment
                        if cls_id == 0:  
                            xyxy = box.xyxy[0].tolist()
                            # Scale coordinates back to original frame size
                            x1 = int(xyxy[0] * x_scale)
                            y1 = int(xyxy[1] * y_scale)
                            x2 = int(xyxy[2] * x_scale)
                            y2 = int(xyxy[3] * y_scale)
                            
                            persons_detected.append({
                                "bbox": [x1, y1, x2 - x1, y2 - y1],
                                "confidence": round(conf, 2)
                            })
                            detections.append({
                                "class": "person",
                                "bbox": [x1, y1, x2 - x1, y2 - y1],
                                "confidence": round(conf, 2),
                                "info": "Operator in zone"
                            })
            except Exception as e:
                print(f"Error during YOLO inference: {e}")

        # 2. Run CV Fire Detection
        fire_dets, fire_mask = self.fire_detector.detect(process_frame, conf_threshold=conf_thresh)
        for fd in fire_dets:
            x, y, w, h = fd["bbox"]
            # Scale back
            rx1 = int(x * x_scale)
            ry1 = int(y * y_scale)
            rw = int(w * x_scale)
            rh = int(h * y_scale)
            
            detections.append({
                "class": "fire",
                "bbox": [rx1, ry1, rw, rh],
                "confidence": fd["confidence"],
                "temperature_c": fd["temperature_c"],
                "glow": fd["glow"],
                "area_px": fd["area_px"]
            })

        # 3. Run CV Smoke Detection
        smoke_dets, smoke_mask = self.smoke_detector.detect(process_frame, conf_threshold=conf_thresh)
        for sd in smoke_dets:
            x, y, w, h = sd["bbox"]
            # Scale back
            rx1 = int(x * x_scale)
            ry1 = int(y * y_scale)
            rw = int(w * x_scale)
            rh = int(h * y_scale)
            
            detections.append({
                "class": "smoke",
                "bbox": [rx1, ry1, rw, rh],
                "confidence": sd["confidence"],
                "density": sd["density"],
                "area_px": sd["area_px"]
            })

        # 4. Calculate Risk Score and Classification
        has_fire = any(d["class"] == "fire" for d in detections)
        has_smoke = any(d["class"] == "smoke" for d in detections)
        has_person = len(persons_detected) > 0
        
        max_fire_conf = max([d["confidence"] for d in detections if d["class"] == "fire"], default=0.0)
        max_smoke_conf = max([d["confidence"] for d in detections if d["class"] == "smoke"], default=0.0)
        
        risk_score = 0.0
        
        if has_fire or has_smoke:
            # Base risk is a function of detection confidences
            base_risk = (max_fire_conf * 60) + (max_smoke_conf * 40)
            risk_score = base_risk
            
            # If a person is present in the hazard environment, risk increases significantly
            if has_person:
                risk_score += 25.0
                
            # Cap at 100
            risk_score = min(risk_score, 100.0)
        
        # Classify hazard risk level
        if risk_score == 0:
            risk_level = "SAFE"
        elif risk_score <= 25.0:
            risk_level = "CAUTION"
        elif risk_score <= 50.0:
            risk_level = "WARNING"
        elif risk_score <= 80.0:
            risk_level = "DANGER"
        else:
            risk_level = "CRITICAL"
            
        inference_time_ms = (time.time() - start_time) * 1000
        
        # 5. Draw Visual Overlays (HUD) on a copy of the original frame
        overlay_frame = frame.copy()
        self.draw_overlay(overlay_frame, detections, risk_level, risk_score, inference_time_ms)
        
        return {
            "annotated_frame": overlay_frame,
            "fire_mask": fire_mask,
            "smoke_mask": smoke_mask,
            "detections": detections,
            "risk_score": round(risk_score, 1),
            "risk_level": risk_level,
            "inference_time_ms": round(inference_time_ms, 1),
            "gpu_usage": 0.0,  # Simulated or derived from torch
            "cpu_usage": 0.0,
            "ram_usage": 0.0
        }

    def draw_overlay(self, frame, detections, risk_level, risk_score, inf_time):
        h, w = frame.shape[:2]
        
        # Colors (BGR)
        COLOR_SAFE = (212, 182, 6)    # Neon Cyan/Blue
        COLOR_CAUTION = (0, 165, 255) # Yellow-Orange
        COLOR_WARNING = (0, 100, 255) # Orange
        COLOR_DANGER = (0, 0, 255)    # Red
        COLOR_CRITICAL = (0, 0, 139)  # Dark Red
        
        risk_colors = {
            "SAFE": (212, 182, 6),
            "CAUTION": (0, 190, 255),
            "WARNING": (0, 120, 255),
            "DANGER": (0, 0, 255),
            "CRITICAL": (0, 0, 180)
        }
        
        theme_color = risk_colors[risk_level]
        
        # 1. Draw Bounding Boxes
        for d in detections:
            x, y, bw, bh = d["bbox"]
            cls = d["class"]
            conf = int(d["confidence"] * 100)
            
            if cls == "fire":
                color = (0, 69, 255)  # Orange-Red
                label = f"FIRE {conf}% | {d.get('temperature_c', 0)}C"
                # Draw animated-like thicker borders
                cv2.rectangle(frame, (x, y), (x+bw, y+bh), color, 2)
                # Outer glowing rect
                cv2.rectangle(frame, (x-2, y-2), (x+bw+2, y+bh+2), (0, 140, 255), 1)
            elif cls == "smoke":
                color = (180, 180, 180) # Gray
                label = f"SMOKE {conf}% | D:{int(d.get('density', 0)*100)}%"
                cv2.rectangle(frame, (x, y), (x+bw, y+bh), color, 2)
            else: # person
                color = (255, 120, 0) # Neon Cyan
                label = f"PERSON {conf}%"
                cv2.rectangle(frame, (x, y), (x+bw, y+bh), color, 2)
                
            # Draw tag label above box
            tf = 1
            cv2.putText(frame, label, (x, max(y - 8, 15)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, color, tf, cv2.LINE_AA)

        # 2. Draw HUD Control Banner (Top left info panel)
        # Transparent background for text panel
        hud_h = 100
        hud_w = 260
        overlay = frame.copy()
        cv2.rectangle(overlay, (10, 10), (10 + hud_w, 10 + hud_h), (25, 20, 15), -1)
        cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)
        
        # HUD Text
        cv2.rectangle(frame, (10, 10), (10 + hud_w, 10 + hud_h), theme_color, 1) # Thin neon border
        
        cv2.putText(frame, f"SYSTEM MONITOR", (20, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)
        cv2.putText(frame, f"Risk: {risk_score}% ({risk_level})", (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 0.45, theme_color, 1, cv2.LINE_AA)
        cv2.putText(frame, f"Inference: {inf_time:.1f}ms", (20, 70), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (200, 200, 200), 1, cv2.LINE_AA)
        cv2.putText(frame, f"Device: {'GPU (CUDA)' if self.use_gpu else 'CPU'}", (20, 90), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (200, 200, 200), 1, cv2.LINE_AA)
        
        # 3. Emergency Status Banner (Blinking red warning on center top if hazard is high)
        if risk_level in ["DANGER", "CRITICAL"]:
            # Blinking banner using seconds parity
            if int(time.time()) % 2 == 0:
                banner_w = 340
                banner_h = 40
                bx = int((w - banner_w) / 2)
                by = 15
                overlay_banner = frame.copy()
                cv2.rectangle(overlay_banner, (bx, by), (bx + banner_w, by + banner_h), (0, 0, 255), -1)
                cv2.addWeighted(overlay_banner, 0.75, frame, 0.25, 0, frame)
                
                label_warn = f"!!! HAZARD DETECTED: {risk_level} !!!"
                text_size = cv2.getTextSize(label_warn, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)[0]
                tx = bx + int((banner_w - text_size[0]) / 2)
                ty = by + int((banner_h + text_size[1]) / 2)
                cv2.putText(frame, label_warn, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)
