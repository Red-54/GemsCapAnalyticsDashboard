// Price and Tick Types
export interface Tick {
  symbol: string
  price: number
  quantity: number
  timestamp: number
  trade_id?: string
  is_buyer_maker?: boolean
}

export interface PriceData {
  price: number
  timestamp: number
  change24h?: number
  changePercent24h?: number
}

export interface Prices {
  [symbol: string]: PriceData
}

// OHLC Types
export interface OHLC {
  symbol: string
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  trade_count?: number
  vwap?: number
}

export type Timeframe = '1s' | '1m' | '5m'

// Analytics Types
export interface PriceStats {
  symbol: string
  window: number
  count: number
  mean: number
  std: number
  min: number
  max: number
  median: number
  vwap?: number
  total_volume: number
  last_price: number
  last_timestamp: number
  returns_mean?: number
  returns_std?: number
  returns_skew?: number
  returns_kurtosis?: number
}

export type RegressionMethod = 'ols' | 'kalman' | 'huber' | 'theil_sen'

export interface HedgeRatioResult {
  method: RegressionMethod
  beta: number
  alpha: number
  r_squared?: number
  std_error?: number
  t_statistic?: number
  p_value?: number
  beta_variance?: number
  window: number
  timestamp: number
}

export interface SpreadResult {
  current_spread: number
  spread_mean: number
  spread_std: number
  zscore: number
  half_life?: number
  window: number
  timestamp: number
  hedge_ratio: number
  hedge_method: string
}

export interface ZScoreResult {
  zscore: number
  spread: number
  spread_mean: number
  spread_std: number
  timestamp: number
  signal: 'long' | 'short' | 'neutral'
  signal_strength: number
}

export interface ADFTestResult {
  test_statistic: number
  p_value: number
  used_lag: number
  n_observations: number
  critical_values: {
    '1%': number
    '5%': number
    '10%': number
  }
  is_stationary: boolean
  timestamp: number
}

export interface CorrelationResult {
  symbol_1: string
  symbol_2: string
  pearson_correlation: number
  window: number
  correlation_mean: number
  correlation_std: number
  correlation_min: number
  correlation_max: number
  max_lag_correlation?: number
  optimal_lag?: number
  timestamp: number
}

export interface BacktestTrade {
  entry_time: number
  entry_price: number
  entry_zscore: number
  exit_time?: number
  exit_price?: number
  exit_zscore?: number
  pnl?: number
  pnl_percent?: number
  direction: 'long' | 'short'
  is_open: boolean
}

export interface BacktestResult {
  entry_threshold: number
  exit_threshold: number
  window: number
  total_trades: number
  winning_trades: number
  losing_trades: number
  win_rate: number
  total_pnl: number
  total_pnl_percent: number
  avg_pnl_per_trade: number
  max_drawdown: number
  sharpe_ratio?: number
  sortino_ratio?: number
  trades: BacktestTrade[]
  current_position?: string
  current_zscore: number
  timestamp: number
}

export interface AnalyticsSummary {
  btc_price: number
  eth_price: number
  spread: number
  zscore: number
  spread_mean: number
  spread_std: number
  hedge_ratio: number
  hedge_method: string
  r_squared?: number
  is_stationary: boolean
  adf_pvalue: number
  correlation: number
  backtest_pnl?: number
  backtest_win_rate?: number
  timestamp: number
  signal: string
  signal_strength: number
}

// Alert Types
export type AlertRuleType = 
  | 'zscore_above' 
  | 'zscore_below' 
  | 'price_above' 
  | 'price_below' 
  | 'spread_above' 
  | 'spread_below' 
  | 'correlation_below'
  | 'volume_spike'

export type AlertCondition = 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'crosses_above' | 'crosses_below'

export interface Alert {
  id: number
  name: string
  rule_type: AlertRuleType
  condition: AlertCondition
  threshold: number
  symbol?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AlertCreate {
  name: string
  rule_type: AlertRuleType
  condition: AlertCondition
  threshold: number
  symbol?: string
}

export interface AlertTrigger {
  alert_id: number
  alert_name: string
  rule_type: string
  condition: string
  threshold: number
  triggered_value: number
  symbol?: string
  message: string
  triggered_at: string
}

// WebSocket Types
export interface WebSocketMessage {
  type: string
  channel?: string
  timestamp?: number
  prices?: Prices
  analytics?: Partial<AnalyticsSummary>
  btc_candle?: OHLC
  eth_candle?: OHLC
  error?: string
}

// Time Series Types
export interface TimeSeriesPoint {
  timestamp: number
  value: number
}

export interface TimeSeriesData {
  spread: TimeSeriesPoint[]
  zscore: TimeSeriesPoint[]
  correlation: TimeSeriesPoint[]
  btc_price: TimeSeriesPoint[]
  eth_price: TimeSeriesPoint[]
  window: number
  timeframe: string
}

// Chart Data Types
export interface ChartDataPoint {
  x: number | Date
  y: number | number[]
}

export interface CandlestickData {
  x: number
  y: [number, number, number, number] // [open, high, low, close]
}

// Dashboard State
export interface DashboardState {
  isConnected: boolean
  timeframe: Timeframe
  window: number
  regressionMethod: RegressionMethod
  prices: Prices
  analytics: Partial<AnalyticsSummary>
  alerts: Alert[]
  triggeredAlerts: AlertTrigger[]
}

