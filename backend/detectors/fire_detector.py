import cv2
import numpy as np

class FireDetector:
    def __init__(self, min_area=150):
        self.min_area = min_area

    def detect(self, frame, conf_threshold=0.5):
        """
        Detects fire in a frame using HSV color segmentation and morphological filters.
        Returns:
            detections: List of dicts representing fire bounding boxes, confidence, temperature, and glow.
            mask: Binary mask of fire pixels.
        """
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        
        # Define HSV ranges for fire colors
        # Red fire core (two ranges due to HSV wrap-around)
        lower_red1 = np.array([0, 120, 120])
        upper_red1 = np.array([10, 255, 255])
        lower_red2 = np.array([170, 120, 120])
        upper_red2 = np.array([180, 255, 255])
        
        # Orange fire flame
        lower_orange = np.array([10, 100, 100])
        upper_orange = np.array([25, 255, 255])
        
        # Yellow fire flame
        lower_yellow = np.array([25, 80, 80])
        upper_yellow = np.array([35, 255, 255])
        
        # Build masks
        mask_red1 = cv2.inRange(hsv, lower_red1, upper_red1)
        mask_red2 = cv2.inRange(hsv, lower_red2, upper_red2)
        mask_orange = cv2.inRange(hsv, lower_orange, upper_orange)
        mask_yellow = cv2.inRange(hsv, lower_yellow, upper_yellow)
        
        # Combine all flame color channels
        fire_mask = cv2.bitwise_or(mask_red1, mask_red2)
        fire_mask = cv2.bitwise_or(fire_mask, mask_orange)
        fire_mask = cv2.bitwise_or(fire_mask, mask_yellow)
        
        # Morphological operations to remove noise
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        fire_mask = cv2.morphologyEx(fire_mask, cv2.MORPH_OPEN, kernel)
        fire_mask = cv2.morphologyEx(fire_mask, cv2.MORPH_CLOSE, kernel)
        
        # Contour detection
        contours, _ = cv2.findContours(fire_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        detections = []
        for contour in contours:
            area = cv2.contourArea(contour)
            if area < self.min_area:
                continue
                
            x, y, w, h = cv2.boundingRect(contour)
            
            # Extract region of interest from BGR and HSV for analysis
            roi_hsv = hsv[y:y+h, x:x+w]
            roi_bgr = frame[y:y+h, x:x+w]
            
            # Calculate fire confidence based on pixel coverage of fire mask in ROI and overall size
            roi_mask = fire_mask[y:y+h, x:x+w]
            pixel_count = np.sum(roi_mask > 0)
            roi_area = w * h
            density = pixel_count / roi_area if roi_area > 0 else 0
            
            # Adjust confidence score based on density and size
            confidence = min(0.4 + (density * 0.4) + (min(area, 5000) / 5000) * 0.2, 1.0)
            
            if confidence < conf_threshold:
                continue
                
            # Fire temperature indicator (simulate temperature based on brightness/color)
            # Bright yellow/white core = higher temperature, orange/red outer = lower temperature
            gray_roi = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2GRAY)
            mean_val = np.mean(gray_roi)
            
            # Map average brightness (0-255) to a typical flame temperature (300°C to 1200°C)
            temperature = int(300 + (mean_val / 255.0) * 900)
            
            # Glow factor (intensity of flickering light around fire)
            # Calculated by standard deviation of intensity (higher variance = more flickering/glow)
            glow = float(np.std(gray_roi) / 128.0)
            glow = min(max(glow, 0.1), 1.0)
            
            detections.append({
                "bbox": [x, y, w, h],
                "confidence": round(confidence, 2),
                "temperature_c": temperature,
                "glow": round(glow, 2),
                "area_px": int(area)
            })
            
        return detections, fire_mask
