"""
Alerts API Routes
CRUD endpoints for alert management
"""

from fastapi import APIRouter, HTTPException, Request, Query
from typing import Optional, List

from app.models.alerts import (
    AlertCreate,
    AlertUpdate,
    AlertResponse,
    AlertHistoryItem,
    AlertsListResponse,
)

router = APIRouter()


@router.get("", response_model=AlertsListResponse)
async def list_alerts(
    request: Request,
    active_only: bool = Query(False, description="Show only active alerts"),
):
    """
    List all alerts
    
    - **active_only**: If true, only show active alerts
    """
    alert_manager = request.app.state.alert_manager
    
    alerts = await alert_manager.get_all_alerts(active_only=active_only)
    active_count = sum(1 for a in alerts if a.get("is_active", True))
    
    alert_responses = [
        AlertResponse(
            id=a["id"],
            name=a["name"],
            rule_type=a["rule_type"],
            condition=a["condition"],
            threshold=a["threshold"],
            symbol=a.get("symbol"),
            is_active=a.get("is_active", True),
            created_at=str(a.get("created_at", "")),
            updated_at=str(a.get("updated_at", "")),
        )
        for a in alerts
    ]
    
    return AlertsListResponse(
        alerts=alert_responses,
        total=len(alerts),
        active_count=active_count,
    )


@router.post("", response_model=AlertResponse)
async def create_alert(
    request: Request,
    alert: AlertCreate,
):
    """
    Create a new alert rule
    
    Rule types:
    - zscore_above, zscore_below
    - price_above, price_below
    - spread_above, spread_below
    - correlation_below
    - volume_spike
    
    Conditions:
    - gt (greater than), lt (less than)
    - gte (>=), lte (<=)
    - eq (equals)
    - crosses_above, crosses_below
    """
    alert_manager = request.app.state.alert_manager
    
    result = await alert_manager.create_alert(
        name=alert.name,
        rule_type=alert.rule_type.value,
        condition=alert.condition.value,
        threshold=alert.threshold,
        symbol=alert.symbol,
    )
    
    return AlertResponse(
        id=result["id"],
        name=result["name"],
        rule_type=result["rule_type"],
        condition=result["condition"],
        threshold=result["threshold"],
        symbol=result.get("symbol"),
        is_active=result.get("is_active", True),
        created_at=str(result.get("created_at", "")),
        updated_at=str(result.get("updated_at", "")),
    )


@router.get("/{alert_id}", response_model=AlertResponse)
async def get_alert(
    request: Request,
    alert_id: int,
):
    """
    Get a specific alert by ID
    """
    alert_manager = request.app.state.alert_manager
    
    result = await alert_manager.get_alert(alert_id)
    
    if not result:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found")
    
    return AlertResponse(
        id=result["id"],
        name=result["name"],
        rule_type=result["rule_type"],
        condition=result["condition"],
        threshold=result["threshold"],
        symbol=result.get("symbol"),
        is_active=result.get("is_active", True),
        created_at=str(result.get("created_at", "")),
        updated_at=str(result.get("updated_at", "")),
    )


@router.put("/{alert_id}", response_model=AlertResponse)
async def update_alert(
    request: Request,
    alert_id: int,
    alert: AlertUpdate,
):
    """
    Update an existing alert
    
    Only provide fields you want to update
    """
    alert_manager = request.app.state.alert_manager
    
    # Build update dict with only provided fields
    update_data = {}
    if alert.name is not None:
        update_data["name"] = alert.name
    if alert.rule_type is not None:
        update_data["rule_type"] = alert.rule_type.value
    if alert.condition is not None:
        update_data["condition"] = alert.condition.value
    if alert.threshold is not None:
        update_data["threshold"] = alert.threshold
    if alert.symbol is not None:
        update_data["symbol"] = alert.symbol
    if alert.is_active is not None:
        update_data["is_active"] = alert.is_active
    
    success = await alert_manager.update_alert(alert_id, **update_data)
    
    if not success:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found")
    
    return await get_alert(request, alert_id)


@router.delete("/{alert_id}")
async def delete_alert(
    request: Request,
    alert_id: int,
):
    """
    Delete an alert
    """
    alert_manager = request.app.state.alert_manager
    
    success = await alert_manager.delete_alert(alert_id)
    
    if not success:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found")
    
    return {"message": f"Alert {alert_id} deleted successfully"}


@router.post("/{alert_id}/toggle")
async def toggle_alert(
    request: Request,
    alert_id: int,
):
    """
    Toggle alert active status
    """
    alert_manager = request.app.state.alert_manager
    
    alert = await alert_manager.get_alert(alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found")
    
    new_status = not alert.get("is_active", True)
    await alert_manager.update_alert(alert_id, is_active=new_status)
    
    return {
        "alert_id": alert_id,
        "is_active": new_status,
        "message": f"Alert {'activated' if new_status else 'deactivated'}",
    }


@router.get("/history/all", response_model=List[AlertHistoryItem])
async def get_all_alert_history(
    request: Request,
    limit: int = Query(100, ge=1, le=1000, description="Number of history items"),
):
    """
    Get alert trigger history for all alerts
    """
    alert_manager = request.app.state.alert_manager
    
    history = await alert_manager.get_alert_history(limit=limit)
    
    return [
        AlertHistoryItem(
            id=h["id"],
            alert_id=h["alert_id"],
            triggered_value=h["triggered_value"],
            triggered_at=h["triggered_at"],
            message=h.get("message"),
        )
        for h in history
    ]


@router.get("/{alert_id}/history", response_model=List[AlertHistoryItem])
async def get_alert_history(
    request: Request,
    alert_id: int,
    limit: int = Query(100, ge=1, le=1000),
):
    """
    Get trigger history for a specific alert
    """
    alert_manager = request.app.state.alert_manager
    
    history = await alert_manager.get_alert_history(alert_id=alert_id, limit=limit)
    
    return [
        AlertHistoryItem(
            id=h["id"],
            alert_id=h["alert_id"],
            triggered_value=h["triggered_value"],
            triggered_at=h["triggered_at"],
            message=h.get("message"),
        )
        for h in history
    ]


@router.get("/stats/summary")
async def get_alert_stats(request: Request):
    """
    Get alert system statistics
    """
    alert_manager = request.app.state.alert_manager
    
    return alert_manager.stats

