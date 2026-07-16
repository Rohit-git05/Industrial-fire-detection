# Pyro-Shield | Industrial Fire & Smoke Detection System

Pyro-Shield is a professional-grade, full-stack real-time safety surveillance platform. It utilizes a hybrid AI vision pipeline (Ultralytics YOLOv8 for person/asset tracking and OpenCV HSV-color/contour segmentations for flame/smoke analysis) to detect hazards and stream active feeds and telemetry metrics over WebSockets to operator dashboards.

## System Tech Stack
* **Frontend**: React, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Axios.
* **Backend**: FastAPI, OpenCV, Ultralytics YOLOv8, PyTorch, SQLAlchemy.
* **Database**: SQLite.
* **Stream Protocol**: base64 JPEG WebSockets.

---

## Folder Architecture
```text
industrial-fire-detection/
├── backend/                  # Python FastAPI API + CV Engine
│   ├── api/                  # REST Controllers (auth, alerts, cameras, logs, etc.)
│   ├── database/             # SQLAlchemy connection schemas, tables, and CRUD
│   ├── detectors/            # Computer vision pipelines (Fire, Smoke, YOLO)
│   ├── websocket/            # Live client WebSockets stream connection managers
│   └── weights/              # YOLO models weight files
├── frontend/                 # React UI Client
│   ├── src/
│   │   ├── components/       # GlassCard, Sidebar, Navbar, Live cards
│   │   ├── context/          # JWT global state management
│   │   ├── pages/            # Dashboard grids, alerts, settings, auth portals
│   │   └── services/         # Axios and WebSocket clients
└── docker-compose.yml        # Docker orchestration file
```

---

## Getting Started (Local Development)

### 1. Requirements
Ensure you have the following system programs installed:
* **Python** (version `3.10` or higher)
* **NodeJS** (version `18` or higher) & **npm**

### 2. Launch Backend Server
1. Navigate into the backend folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Boot the API dev server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   * *Note*: The backend automatically runs database migrations, creates the `database.db` file, and seeds a default Admin operator user and two camera feeds.

### 3. Launch Frontend Client
1. Navigate into the frontend folder:
   ```bash
   cd ../frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Start Vite dev server:
   ```bash
   npm run dev
   ```
4. Open the console link inside your browser: `http://localhost:5173`.

---

## Gateway Operator Credentials
Authenticate access with these pre-seeded credentials:
* **Username**: `admin`
* **Password**: `admin123`

---

## Deployment (Docker Compose)
Initialize the entire stack inside Docker containers using:
```bash
docker-compose up --build
```
* **Frontend Interface**: `http://localhost`
* **Backend API Documentation**: `http://localhost:8000/docs`
