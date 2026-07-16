# Pyro-Shield Safety OS | Technical System Documentation

This manual explains the architecture, databases, computer vision algorithms, and real-time streaming processes of the **Industrial Fire & Smoke Detection System** (Pyro-Shield).

---

## 1. High-Level System Architecture

Pyro-Shield is structured as a full-stack real-time computer vision platform. The following diagram illustrates the flow of frames from a camera source through the vision pipelines, database logs, and down to the client UI.

```mermaid
graph TD
    %% Source Ingestions
    A[Webcam / RTSP / Video Source] -->|OpenCV Ingestion| B[Camera Stream Worker Thread]
    
    %% Backend Concurrency & Detection
    subgraph FastAPI Backend & CV Engine
        B -->|BGR Frame Matrix| C[Unified Detector Engine]
        C -->|Deep Learning| D[YOLOv8 Object Tracker]
        C -->|Custom OpenCV CV| E[HSV Color Segmentation]
        D -->|Operator Locations| F[Risk Assessment Core]
        E -->|Contours & Heat Masks| F
        F -->|Risk Classification & HUD Drawing| G[Processed JPEG Frame]
        
        %% Database & Storage
        F -->|Continuous Alerts Check| H[SQLite Database]
        F -->|Trigger Snapshots| I[Local Assets Folder /screenshots]
    end
    
    %% Communication
    G -->|Base64 Encoded JSON Payload| J[Camera WebSocket Route]
    H -->|Aggregations & CRUD API| K[REST API Controllers]
    F -->|System Broadcast Event| L[Alerts WebSocket Route]
    
    %% Frontend Client
    subgraph React TypeScript Frontend
        J -->|Decodes Frame & Metas| M[CameraStreamCard UI]
        L -->|Pings Desktop Notifications & Buzzer| N[Navbar Notifications HUD]
        K -->|Charts / Tables Queries| O[Analytics & Alerts Timeline Views]
      end
```

---

## 2. Computer Vision Pipeline (Core Logic)

The system runs a **hybrid AI + Heuristic pipeline** inside `backend/detectors/yolo_detector.py`. 

### A. YOLOv8 Object Tracking
* **Role**: Tracks humans/operators in active industrial zones.
* **Why?**: Standard CCTV cameras can detect fire, but **risk levels escalate exponentially** if workers are trapped or operating machinery inside a hazard zone.
* **Inference**: If a GPU is available, PyTorch leverages CUDA and runs FP16 floating-point values to save memory. 

### B. Custom Fire Detector (`fire_detector.py`)
Fire detection operates by segmenting the bright, hot flame core and outer flickers:
1. **HSV Color Mapping**: BGR frames are converted to HSV. Fire is segmented using multi-spectrum limits:
   * **Red core wrap-around**: $H[0, 10]$ & $H[170, 180]$
   * **Orange middle**: $H[10, 25]$
   * **Yellow crown**: $H[25, 35]$
2. **Morphological Cleaning**: Applies opening and closing filters (using an ellipse kernel) to erase small camera sensor noise and merge broken flame contours:
   $$\text{Opening} = (A \ominus B) \oplus B \quad ; \quad \text{Closing} = (A \oplus B) \ominus B$$
3. **Contour Extraction**: Identifies closed shapes (`cv2.findContours`). Shapes smaller than `150` pixels are filtered out.
4. **Physical Telemetry Math**:
   * **Flame Temperature**: Modeled by mapping the average pixel brightness/luminosity ($Y$) of the flame region from $100\rightarrow255$ to standard flame temperatures ($300^\circ\text{C}\rightarrow 1200^\circ\text{C}$):
     $$T = 300 + \left(\frac{\text{Mean}(Y)}{255}\right) \times 900$$
   * **Flame Glow (Flickering)**: Modeled by calculating the standard deviation of the luminance, representing flickering intensity.

### C. Custom Smoke Detector (`smoke_detector.py`)
Smoke is diffuse and has lower color saturation, meaning standard static filters are highly prone to false positives (like gray walls or pipes). The system solves this by combining motion analysis and grayscale filtering:
1. **Background Subtraction (MOG2)**: Evaluates motion signatures. Moving objects (like rising smoke clouds) are isolated from static backgrounds using a Mixture of Gaussians model:
   $$P(X_t) = \sum_{i=1}^{K} w_{i,t} \cdot \eta(X_t; \mu_{i,t}, \Sigma_{i,t})$$
2. **Grayscale Mask**: Extracts pixels matching grayscale profiles (low saturation $S$, varying brightness $V$):
   * **Saturation limit**: $S \le 40$
   * **Value limit**: $V$ ranges from $20\rightarrow 255$ (ranging from dark soot to light smoke).
3. **Intersection Mask**: Intersects the motion mask and the grayscale mask:
   $$\text{Smoke Mask} = \text{Motion Mask} \cap \text{Grayscale Mask}$$
4. **Density Calculation**: Calculates the percentage of active smoke pixels inside the bounding box.
5. **Temporal Smoothing**: Keeps a queue history of the last 10 frames. Smoke alerts are only generated if motion is detected in at least 30% of recent frames, preventing false alarms from sudden light changes.

### D. Hazard Risk Classification
The system combines YOLOv8 tracking and OpenCV segmentations to evaluate risk:
* **`SAFE`** ($0\%$): No anomalies detected.
* **`CAUTION`** ($1\% - 25\%$): Minor smoke or small flame flicker detected.
* **`WARNING`** ($26\% - 50\%$): Solid smoke cloud or visible flames present.
* **`DANGER`** ($51\% - 80\%$): Spreading fire or dense smoke clouds.
* **`CRITICAL`** ($81\% - 100\%$): High-temperature fire active **AND** a human operator is detected in the zone.

---

## 3. Database Schema Design

The system uses an SQLite database (`backend/database.db`) configured through SQLAlchemy:

```text
  +-----------------------------------+        +-----------------------------------+
  |               users               |        |              cameras              |
  +-----------------------------------+        +-----------------------------------+
  | id: Integer [PK]                  |        | id: Integer [PK]                  |
  | username: String [Unique]         |        | name: String                      |
  | email: String [Unique]            |        | source_type: String               |
  | password_hash: String             |        | source_url: String                |
  | role: String (admin/op/viewer)    |        | fps_limit: Integer                |
  | is_active: Boolean                |        | created_at: DateTime              |
  +-----------------------------------+        +-----------------------------------+
                   |                                             |
                   |                                             | 1
                   |                                             |
                   | 0..*                                        | 0..*
                   | (acknowledged_by)                           v
                   |                           +-----------------------------------+
                   |                           |              alerts               |
                   +-------------------------->+-----------------------------------+
                                               | id: Integer [PK]                  |
                                               | camera_id: Integer [FK]           |
                                               | camera_name: String               |
                                               | timestamp: DateTime               |
                                               | fire_confidence: Float            |
                                               | smoke_confidence: Float           |
                                               | risk_level: String                |
                                               | risk_score: Float                 |
                                               | screenshot_path: String [Null]    |
                                               | video_path: String [Null]         |
                                               | duration: Float                   |
                                               | is_acknowledged: Boolean          |
                                               +-----------------------------------+
```

---

## 4. Multi-Threaded WebSocket Concurrency Model

Streaming video to multiple browsers without slowing down the server is handled inside `backend/websocket/manager.py`:

* **`CameraStreamWorker` Thread**:
  When a user subscribes to a camera, the server spins up a background thread dedicated to that feed. 
  1. It captures frames from OpenCV.
  2. Runs the frame through the detector pipeline.
  3. Compresses the annotated frame into a JPEG image, encodes it to **base64**, and adds it to a JSON payload.
  4. Broadcasts the JSON payload to all connected WebSockets for that camera.
  5. If no users are viewing a camera, the worker thread automatically terminates to save CPU/GPU resources.
* **Database Cooldown Throttling**:
  If a fire is burning, frames are processed at 30 FPS. To prevent the database from being flooded with 30 alerts per second, the stream worker uses an alert cooldown timer (default: `10 seconds`). Only one alert record and snapshot are saved to the database during each cooldown window.

---

## 5. REST API Routes Map

The API backend exposes the following endpoints (protected by JWT role guards):

| Endpoint Route | HTTP Method | Access Clearance | Description |
| :--- | :--- | :--- | :--- |
| `/api/auth/signup` | `POST` | Public | Registers a new operator. First user is Admin. |
| `/api/auth/login` | `POST` | Public | Authenticates credentials; returns JWT. |
| `/api/cameras` | `GET` | Viewer+ | Lists all active cameras. |
| `/api/cameras` | `POST` | Operator+ | Registers a new camera stream index or RTSP. |
| `/api/cameras/{id}` | `DELETE` | Admin | Removes a camera stream from database. |
| `/api/detection/control/{id}/{action}` | `POST` | Operator+ | Start, Stop, or Pause the camera stream worker. |
| `/api/detection/snapshot/{id}` | `POST` | Operator+ | Trigger a manual JPEG snapshot of a stream. |
| `/api/alerts` | `GET` | Viewer+ | Query historical alert logs with filters. |
| `/api/alerts/acknowledge/{id}` | `POST` | Operator+ | Acknowledge/verify safety status of an alert. |
| `/api/analytics/dashboard-stats` | `GET` | Viewer+ | Get telemetry counters and hardware loads. |
| `/api/reports/export` | `GET` | Viewer+ | Export logs as CSV, Excel, or printable HTML PDF. |
| `/api/settings` | `PUT` | Admin | Calibrate confidence, GPU toggles, webhooks. |
| `/api/logs` | `GET` | Admin | Tail console execution logs (`system.log`). |

---

## 6. Frontend State Design

The frontend is a React Single Page Application:
* **`AuthContext.tsx`**: Wraps the app. Caches the JWT and user roles in `localStorage`. Automatically configures Axios interceptors to inject the token header or redirect on expiry.
* **HTML5 Canvas Audio Alerts**: Uses the browser's native **Web Audio API** (`AudioContext`) to generate emergency warning sounds during alarms, removing the need for external sound files.
* **Notification WebSockets**: The dashboard maintains a global WebSocket connection to `/api/alerts/ws`. If a camera in another room flags a hazard, the navbar immediately rings the notification bell, plays the buzzer, and triggers a browser desktop notification.
* **Recharts Dashboard**: Renders real-time charts by grouping historical query models:
  * Area Curves for risk index logs.
  * Side-by-side bar charts for Fire vs Smoke logs.
  * Donut charts for risk classifications distribution.
