from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse, HTMLResponse
from sqlalchemy.orm import Session
import pandas as pd
import io
from datetime import datetime

from database import connection, crud, models
from utils.auth import get_current_active_user

router = APIRouter(prefix="/api/reports", tags=["Safety Reports"])

@router.get("/export")
def export_report(
    format: str = Query("csv", description="Export format: csv, excel, html"),
    risk_level: str = None,
    db: Session = Depends(connection.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """
    Export all historical fire & smoke alert logs in CSV, Excel, or HTML layouts.
    """
    # Query matching logs
    query = db.query(models.Alert)
    if risk_level:
        query = query.filter(models.Alert.risk_level == risk_level)
    alerts = query.order_by(models.Alert.timestamp.desc()).all()
    
    # Map to list of dicts
    data = []
    for a in alerts:
        data.append({
            "ID": a.id,
            "Camera ID": a.camera_id,
            "Camera Name": a.camera_name,
            "Timestamp (UTC)": a.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "Fire Confidence (%)": round(a.fire_confidence * 100, 1),
            "Smoke Confidence (%)": round(a.smoke_confidence * 100, 1),
            "Risk Level": a.risk_level,
            "Risk Score (%)": a.risk_score,
            "Duration (sec)": a.duration,
            "Acknowledged": "Yes" if a.is_acknowledged else "No"
        })
        
    df = pd.DataFrame(data)
    
    # Handle CSV Export
    if format == "csv":
        stream = io.StringIO()
        df.to_csv(stream, index=False)
        response = StreamingResponse(
            iter([stream.getvalue()]),
            media_type="text/csv"
        )
        response.headers["Content-Disposition"] = f"attachment; filename=safety_report_{int(datetime.utcnow().timestamp())}.csv"
        return response
        
    # Handle Excel Export
    elif format == "excel":
        stream = io.BytesIO()
        with pd.ExcelWriter(stream, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="Alert Logs")
        stream.seek(0)
        response = StreamingResponse(
            io.BytesIO(stream.read()),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        response.headers["Content-Disposition"] = f"attachment; filename=safety_report_{int(datetime.utcnow().timestamp())}.xlsx"
        return response
        
    # Handle HTML printable layouts
    elif format == "html":
        # Create an industrial dashboard styled print layout
        html_content = f"""
        <html>
        <head>
            <title>Industrial Fire & Smoke Detection Safety Report</title>
            <style>
                body {{ font-family: Arial, sans-serif; background-color: #ffffff; color: #333333; margin: 30px; }}
                h1 {{ color: #1e293b; border-bottom: 2px solid #ef4444; padding-bottom: 10px; }}
                .meta {{ margin-bottom: 20px; font-size: 14px; color: #64748b; }}
                table {{ width: 100%; border-collapse: collapse; margin-top: 20px; }}
                th, td {{ border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 13px; }}
                th {{ background-color: #f1f5f9; color: #1e293b; }}
                tr:nth-child(even) {{ background-color: #f8fafc; }}
                .CRITICAL {{ color: #b91c1c; font-weight: bold; }}
                .DANGER {{ color: #dc2626; font-weight: bold; }}
                .WARNING {{ color: #ea580c; }}
                .CAUTION {{ color: #d97706; }}
                .SAFE {{ color: #16a34a; }}
            </style>
        </head>
        <body onload="window.print()">
            <h1>Industrial Fire & Smoke Detection System</h1>
            <div class="meta">
                <strong>Safety Audit Report</strong><br/>
                Generated on: {datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")} UTC<br/>
                Total Logged Alerts: {len(alerts)}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Timestamp</th>
                        <th>Camera</th>
                        <th>Risk Level</th>
                        <th>Risk Score</th>
                        <th>Fire Conf.</th>
                        <th>Smoke Conf.</th>
                        <th>Duration (s)</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
        """
        for a in alerts:
            ack_status = "Acknowledged" if a.is_acknowledged else "UNACKNOWLEDGED"
            html_content += f"""
                    <tr>
                        <td>{a.timestamp.strftime("%Y-%m-%d %H:%M:%S")}</td>
                        <td>{a.camera_name} (ID: {a.camera_id})</td>
                        <td class="{a.risk_level}">{a.risk_level}</td>
                        <td>{a.risk_score}%</td>
                        <td>{int(a.fire_confidence*100)}%</td>
                        <td>{int(a.smoke_confidence*100)}%</td>
                        <td>{a.duration}s</td>
                        <td>{ack_status}</td>
                    </tr>
            """
        html_content += """
                </tbody>
            </table>
        </body>
        </html>
        """
        return HTMLResponse(content=html_content)
        
    else:
        raise HTTPException(status_code=400, detail="Invalid format. Supported formats: csv, excel, html")
