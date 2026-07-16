import cv2
import numpy as np
from collections import deque

class SmokeDetector:
    def __init__(self, min_area=300, max_history=10):
        # Using MOG2 background subtractor to detect moving smoke clouds
        self.back_sub = cv2.createBackgroundSubtractorMOG2(history=300, varThreshold=24, detectShadows=False)
        self.min_area = min_area
        # Temporal smoothing history for bounding boxes
        self.history = deque(maxlen=max_history)

    def detect(self, frame, conf_threshold=0.5):
        """
        Detects smoke in a frame using background subtraction, HSV filters, and temporal metrics.
        Returns:
            detections: List of dicts representing smoke bounding boxes, confidence, and density.
            mask: Binary mask of smoke pixels.
        """
        # 1. Motion Mask
        motion_mask = self.back_sub.apply(frame)
        
        # 2. HSV Color Segmentation for Smoke (Gray, Dark, White shades)
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        
        # Grayscale smoke has low saturation (S) and varying brightness (V)
        # Gray Smoke
        lower_gray = np.array([0, 0, 80])
        upper_gray = np.array([180, 40, 200])
        
        # Dark/Black Smoke
        lower_dark = np.array([0, 0, 20])
        upper_dark = np.array([180, 25, 80])
        
        # White Smoke
        lower_white = np.array([0, 0, 200])
        upper_white = np.array([180, 30, 255])
        
        mask_gray = cv2.inRange(hsv, lower_gray, upper_gray)
        mask_dark = cv2.inRange(hsv, lower_dark, upper_dark)
        mask_white = cv2.inRange(hsv, lower_white, upper_white)
        
        # Combine all smoke color masks
        smoke_color_mask = cv2.bitwise_or(mask_gray, mask_dark)
        smoke_color_mask = cv2.bitwise_or(smoke_color_mask, mask_white)
        
        # 3. Intersect Motion and Smoke Color Profile
        smoke_mask = cv2.bitwise_and(motion_mask, smoke_color_mask)
        
        # 4. Morphological cleaning (Open to remove noise, Close to fill holes)
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
        smoke_mask = cv2.morphologyEx(smoke_mask, cv2.MORPH_OPEN, kernel)
        smoke_mask = cv2.morphologyEx(smoke_mask, cv2.MORPH_CLOSE, kernel)
        
        # 5. Contours detection
        contours, _ = cv2.findContours(smoke_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        detections = []
        current_frame_dets = []
        
        for contour in contours:
            area = cv2.contourArea(contour)
            if area < self.min_area:
                continue
                
            x, y, w, h = cv2.boundingRect(contour)
            
            # Density: Ratio of active smoke pixels to bounding box area
            roi_mask = smoke_mask[y:y+h, x:x+w]
            active_pixels = np.sum(roi_mask > 0)
            box_area = w * h
            density = active_pixels / box_area if box_area > 0 else 0
            
            # Confidence calculation based on area and density
            # Smoke is diffuse, so moderate density with medium-to-large area is typical
            confidence = min(0.3 + (density * 0.4) + (min(area, 8000) / 8000) * 0.3, 1.0)
            
            if confidence < conf_threshold:
                continue
                
            current_frame_dets.append({
                "bbox": [x, y, w, h],
                "confidence": round(confidence, 2),
                "density": round(density, 2),
                "area_px": int(area)
            })
            
        # 6. Temporal Smoothing: Ensure motion is persistent over frames
        self.history.append(current_frame_dets)
        
        # If we have enough history, cross-validate detections
        # If the area was active in at least 30% of recent frames, we yield it
        if len(self.history) >= 3:
            # Simple approach: Return current frame detections but adjust confidence based on persistence
            persistence_factor = 0.8
            # Verify if there was recent smoke activity in general
            recent_activity_count = sum(1 for frame_dets in self.history if len(frame_dets) > 0)
            ratio = recent_activity_count / len(self.history)
            
            for det in current_frame_dets:
                # Scale confidence by the historic smoke presence ratio
                smoothed_conf = det["confidence"] * (0.6 + 0.4 * ratio)
                det["confidence"] = round(min(smoothed_conf, 1.0), 2)
                if det["confidence"] >= conf_threshold:
                    detections.append(det)
        else:
            detections = current_frame_dets
            
        return detections, smoke_mask
