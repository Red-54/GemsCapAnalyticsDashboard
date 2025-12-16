"""
Alert Manager Service
Manages alert rules and evaluates them against incoming data
"""

import asyncio
from typing import Dict, Any, Optional, List, Callable
from datetime import datetime

from app.storage.sqlite_client import SQLiteClient
from app.storage.redis_client import RedisClient
from app.models.alerts import AlertRuleType, AlertCondition, AlertTrigger
from app.utils.logging import get_logger

logger = get_logger(__name__)


class AlertManager:
    """
    Manages alert rules and evaluates them against market data
    
    Features:
    - CRUD operations for alert rules
    - Real-time evaluation of alerts
    - Cross-threshold detection (for crossing alerts)
    - Alert history tracking
    - WebSocket notification support
    """
    
    def __init__(
        self,
        sqlite_client: SQLiteClient,
        redis_client: RedisClient,
    ):
        self.sqlite_client = sqlite_client
        self.redis_client = redis_client
        
        # Cached alert rules (loaded from DB)
        self._rules: List[Dict[str, Any]] = []
        
        # Previous values for crossing detection
        self._previous_values: Dict[str, float] = {}
        
        # Latest analytics values
        self._analytics_values: Dict[str, float] = {}
        
        # Callbacks for triggered alerts
        self._alert_callbacks: List[Callable] = []
        
        # Cooldown tracking (prevent spam)
        self._last_triggered: Dict[int, datetime] = {}
        self._cooldown_seconds = 60  # Minimum time between triggers
        
        # Statistics
        self._alerts_triggered = 0
        self._evaluations = 0
    
    @property
    def stats(self) -> Dict[str, Any]:
        """Get alert manager statistics"""
        return {
            "alerts_triggered": self._alerts_triggered,
            "evaluations": self._evaluations,
            "active_rules": len([r for r in self._rules if r.get("is_active", True)]),
            "total_rules": len(self._rules),
        }
    
    async def load_rules(self) -> None:
        """Load alert rules from database"""
        self._rules = await self.sqlite_client.get_alerts(active_only=True)
        logger.info("Loaded alert rules", count=len(self._rules))
    
    def add_callback(self, callback: Callable) -> None:
        """Add callback for triggered alerts"""
        self._alert_callbacks.append(callback)
    
    def update_analytics(self, key: str, value: float) -> None:
        """
        Update analytics values for alert evaluation
        
        Args:
            key: Analytics key (e.g., 'zscore', 'spread', 'correlation')
            value: Current value
        """
        # Store previous value for crossing detection
        if key in self._analytics_values:
            self._previous_values[key] = self._analytics_values[key]
        self._analytics_values[key] = value
    
    async def check_tick(self, tick: Dict[str, Any]) -> None:
        """
        Check tick against price-based alert rules
        
        Args:
            tick: Tick data dictionary
        """
        symbol = tick["symbol"]
        price = tick["price"]
        
        # Update price tracking
        price_key = f"price_{symbol}"
        if price_key in self._analytics_values:
            self._previous_values[price_key] = self._analytics_values[price_key]
        self._analytics_values[price_key] = price
        
        # Evaluate price-based rules
        for rule in self._rules:
            if not rule.get("is_active", True):
                continue
            
            rule_type = rule["rule_type"]
            rule_symbol = rule.get("symbol", "").lower()
            
            # Check if rule applies to this symbol
            if rule_type in ["price_above", "price_below"]:
                if rule_symbol and rule_symbol != symbol:
                    continue
                
                await self._evaluate_rule(rule, price, price_key)
    
    async def check_analytics(self) -> None:
        """
        Check all analytics-based alert rules
        Should be called after analytics are updated
        """
        self._evaluations += 1
        
        for rule in self._rules:
            if not rule.get("is_active", True):
                continue
            
            rule_type = rule["rule_type"]
            
            # Get the appropriate value based on rule type
            value = None
            value_key = None
            
            if rule_type in ["zscore_above", "zscore_below"]:
                value = self._analytics_values.get("zscore")
                value_key = "zscore"
            elif rule_type in ["spread_above", "spread_below"]:
                value = self._analytics_values.get("spread")
                value_key = "spread"
            elif rule_type == "correlation_below":
                value = self._analytics_values.get("correlation")
                value_key = "correlation"
            elif rule_type == "volume_spike":
                value = self._analytics_values.get("volume")
                value_key = "volume"
            
            if value is not None:
                await self._evaluate_rule(rule, value, value_key)
    
    async def _evaluate_rule(
        self,
        rule: Dict[str, Any],
        current_value: float,
        value_key: str,
    ) -> None:
        """
        Evaluate a single rule against a value
        
        Args:
            rule: Alert rule dictionary
            current_value: Current value to check
            value_key: Key for previous value lookup
        """
        rule_id = rule["id"]
        condition = rule["condition"]
        threshold = rule["threshold"]
        previous_value = self._previous_values.get(value_key)
        
        triggered = False
        
        # Evaluate condition
        if condition == "gt" or condition == AlertCondition.GREATER_THAN.value:
            triggered = current_value > threshold
        elif condition == "lt" or condition == AlertCondition.LESS_THAN.value:
            triggered = current_value < threshold
        elif condition == "gte" or condition == AlertCondition.GREATER_EQUAL.value:
            triggered = current_value >= threshold
        elif condition == "lte" or condition == AlertCondition.LESS_EQUAL.value:
            triggered = current_value <= threshold
        elif condition == "eq" or condition == AlertCondition.EQUALS.value:
            triggered = abs(current_value - threshold) < 0.0001
        elif condition == "crosses_above" or condition == AlertCondition.CROSSES_ABOVE.value:
            if previous_value is not None:
                triggered = previous_value <= threshold and current_value > threshold
        elif condition == "crosses_below" or condition == AlertCondition.CROSSES_BELOW.value:
            if previous_value is not None:
                triggered = previous_value >= threshold and current_value < threshold
        
        if triggered:
            await self._trigger_alert(rule, current_value)
    
    async def _trigger_alert(
        self,
        rule: Dict[str, Any],
        triggered_value: float,
    ) -> None:
        """
        Handle a triggered alert
        
        Args:
            rule: The triggered rule
            triggered_value: The value that triggered the alert
        """
        rule_id = rule["id"]
        
        # Check cooldown
        last_triggered = self._last_triggered.get(rule_id)
        if last_triggered:
            elapsed = (datetime.now() - last_triggered).total_seconds()
            if elapsed < self._cooldown_seconds:
                return
        
        # Update cooldown
        self._last_triggered[rule_id] = datetime.now()
        self._alerts_triggered += 1
        
        # Create alert trigger
        message = self._build_alert_message(rule, triggered_value)
        
        alert_trigger = {
            "alert_id": rule_id,
            "alert_name": rule["name"],
            "rule_type": rule["rule_type"],
            "condition": rule["condition"],
            "threshold": rule["threshold"],
            "triggered_value": triggered_value,
            "symbol": rule.get("symbol"),
            "message": message,
            "triggered_at": datetime.now().isoformat(),
        }
        
        # Record in database
        await self.sqlite_client.record_alert_trigger(
            alert_id=rule_id,
            triggered_value=triggered_value,
            message=message,
        )
        
        # Publish to Redis for WebSocket clients
        await self.redis_client.publish_alert(alert_trigger)
        
        # Call callbacks
        for callback in self._alert_callbacks:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(alert_trigger)
                else:
                    callback(alert_trigger)
            except Exception as e:
                logger.error("Alert callback error", error=str(e))
        
        logger.info(
            "Alert triggered",
            alert_name=rule["name"],
            rule_type=rule["rule_type"],
            threshold=rule["threshold"],
            value=triggered_value,
        )
    
    def _build_alert_message(
        self,
        rule: Dict[str, Any],
        triggered_value: float,
    ) -> str:
        """Build human-readable alert message"""
        rule_type = rule["rule_type"]
        condition = rule["condition"]
        threshold = rule["threshold"]
        name = rule["name"]
        symbol = rule.get("symbol", "")
        
        condition_text = {
            "gt": "exceeded",
            "lt": "fell below",
            "gte": "reached or exceeded",
            "lte": "reached or fell below",
            "eq": "equals",
            "crosses_above": "crossed above",
            "crosses_below": "crossed below",
        }.get(condition, condition)
        
        symbol_text = f" for {symbol.upper()}" if symbol else ""
        
        return (
            f"{name}: {rule_type.replace('_', ' ').title()}{symbol_text} "
            f"{condition_text} {threshold:.4f} (current: {triggered_value:.4f})"
        )
    
    # ==================== CRUD Operations ====================
    
    async def create_alert(
        self,
        name: str,
        rule_type: str,
        condition: str,
        threshold: float,
        symbol: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a new alert rule"""
        alert_id = await self.sqlite_client.create_alert(
            name=name,
            rule_type=rule_type,
            condition=condition,
            threshold=threshold,
            symbol=symbol,
        )
        
        # Reload rules
        await self.load_rules()
        
        return await self.get_alert(alert_id)
    
    async def get_alert(self, alert_id: int) -> Optional[Dict[str, Any]]:
        """Get an alert by ID"""
        return await self.sqlite_client.get_alert(alert_id)
    
    async def get_all_alerts(self, active_only: bool = False) -> List[Dict[str, Any]]:
        """Get all alerts"""
        return await self.sqlite_client.get_alerts(active_only=active_only)
    
    async def update_alert(self, alert_id: int, **kwargs) -> bool:
        """Update an alert rule"""
        result = await self.sqlite_client.update_alert(alert_id, **kwargs)
        if result:
            await self.load_rules()
        return result
    
    async def delete_alert(self, alert_id: int) -> bool:
        """Delete an alert rule"""
        result = await self.sqlite_client.delete_alert(alert_id)
        if result:
            await self.load_rules()
        return result
    
    async def get_alert_history(
        self,
        alert_id: Optional[int] = None,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """Get alert trigger history"""
        return await self.sqlite_client.get_alert_history(
            alert_id=alert_id,
            limit=limit,
        )

