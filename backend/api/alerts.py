from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session
from typing import List, Optional

from database import crud, schemas, connection, models
from utils.auth import get_current_active_user, get_operator_user
from websocket.manager import manager

router = APIRouter(prefix="/api/alerts", tags=["Alerts System"])

@router.websocket("/ws")
async def alerts_websocket(websocket: WebSocket):
    """
    WebSocket endpoint for system-wide real-time alerts.
    Operators connect here to get popups/notifications when any camera detects fire/smoke.
    """
    await manager.connect_alerts(websocket)
    try:
        while True:
            # Maintain connection and listen for client heartbeats/pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect_alerts(websocket)
    except Exception as e:
        print(f"Alerts WS error: {e}")
        manager.disconnect_alerts(websocket)

@router.get("", response_model=List[schemas.AlertResponse])
def read_alerts(
    skip: int = 0,
    limit: int = 50,
    risk_level: Optional[str] = None,
    acknowledged: Optional[bool] = None,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """
    Retrieve past fire & smoke detection alerts with filter criteria.
    """
    return crud.get_alerts(db, skip=skip, limit=limit, risk_level=risk_level, acknowledged=acknowledged)

@router.post("/acknowledge/{alert_id}", response_model=schemas.AlertResponse)
def acknowledge_alert(
    alert_id: int,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_operator_user)
):
    """
    Acknowledge an alert to verify that safety personnel are addressing the issue.
    """
    db_alert = crud.get_alert(db, alert_id)
    if not db_alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return crud.acknowledge_alert(db, alert_id=alert_id, user_id=current_user.id)
