import type {
  OHLC,
  Timeframe,
  PriceStats,
  HedgeRatioResult,
  SpreadResult,
  ZScoreResult,
  ADFTestResult,
  CorrelationResult,
  BacktestResult,
  AnalyticsSummary,
  Alert,
  AlertCreate,
  RegressionMethod,
  TimeSeriesData,
} from '@/types'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl
  }

  private async fetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Request failed' }))
      throw new Error(error.detail || `HTTP ${response.status}`)
    }

    return response.json()
  }

  // Data endpoints
  async getPrices(): Promise<{ prices: Record<string, { price: number; timestamp: number }> }> {
    return this.fetch('/api/data/prices')
  }

  async getOHLC(
    symbol: string,
    timeframe: Timeframe = '1m',
    limit: number = 500
  ): Promise<OHLC[]> {
    const params = new URLSearchParams({
      symbol,
      timeframe,
      limit: limit.toString(),
    })
    return this.fetch(`/api/data/ohlc?${params}`)
  }

  async getSymbols(): Promise<{ symbols: string[]; symbols_upper: string[] }> {
    return this.fetch('/api/data/symbols')
  }

  async uploadOHLC(file: File, symbol: string): Promise<{ message: string; records: number }> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('symbol', symbol)

    const response = await fetch(`${this.baseUrl}/api/data/upload-ohlc`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Upload failed' }))
      throw new Error(error.detail)
    }

    return response.json()
  }

  // Analytics endpoints
  async getPriceStats(
    symbol: string,
    window: number = 100,
    timeframe: string = '1s'
  ): Promise<PriceStats> {
    const params = new URLSearchParams({
      symbol,
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/stats?${params}`)
  }

  async getHedgeRatio(
    method: RegressionMethod = 'ols',
    window: number = 100,
    timeframe: string = '1s'
  ): Promise<HedgeRatioResult> {
    const params = new URLSearchParams({
      method,
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/hedge-ratio?${params}`)
  }

  async getAllHedgeRatios(
    window: number = 100,
    timeframe: string = '1s'
  ): Promise<Record<string, HedgeRatioResult>> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/hedge-ratio/all?${params}`)
  }

  async getSpread(
    window: number = 100,
    method: RegressionMethod = 'ols',
    timeframe: string = '1s'
  ): Promise<SpreadResult> {
    const params = new URLSearchParams({
      window: window.toString(),
      method,
      timeframe,
    })
    return this.fetch(`/api/analytics/spread?${params}`)
  }

  async getZScore(window: number = 100, timeframe: string = '1s'): Promise<ZScoreResult> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/zscore?${params}`)
  }

  async getADFTest(window: number = 100, timeframe: string = '1s'): Promise<ADFTestResult> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/adf-test?${params}`)
  }

  async getCorrelation(window: number = 50, timeframe: string = '1s'): Promise<CorrelationResult> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/correlation?${params}`)
  }

  async runBacktest(
    window: number = 100,
    entryThreshold: number = 2.0,
    exitThreshold: number = 0.0,
    timeframe: string = '1m',
    dataPoints: number = 500
  ): Promise<BacktestResult> {
    const params = new URLSearchParams({
      window: window.toString(),
      entry_threshold: entryThreshold.toString(),
      exit_threshold: exitThreshold.toString(),
      timeframe,
      data_points: dataPoints.toString(),
    })
    return this.fetch(`/api/analytics/backtest?${params}`)
  }

  async getAnalyticsSummary(
    window: number = 100,
    timeframe: string = '1s'
  ): Promise<AnalyticsSummary> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
    })
    return this.fetch(`/api/analytics/summary?${params}`)
  }

  async getTimeSeries(
    window: number = 100,
    timeframe: string = '1m',
    dataPoints: number = 500
  ): Promise<TimeSeriesData> {
    const params = new URLSearchParams({
      window: window.toString(),
      timeframe,
      data_points: dataPoints.toString(),
    })
    return this.fetch(`/api/analytics/time-series?${params}`)
  }

  // Alert endpoints
  async getAlerts(activeOnly: boolean = false): Promise<{ alerts: Alert[]; total: number }> {
    const params = new URLSearchParams({
      active_only: activeOnly.toString(),
    })
    return this.fetch(`/api/alerts?${params}`)
  }

  async createAlert(alert: AlertCreate): Promise<Alert> {
    return this.fetch('/api/alerts', {
      method: 'POST',
      body: JSON.stringify(alert),
    })
  }

  async deleteAlert(id: number): Promise<void> {
    await this.fetch(`/api/alerts/${id}`, { method: 'DELETE' })
  }

  async toggleAlert(id: number): Promise<{ alert_id: number; is_active: boolean }> {
    return this.fetch(`/api/alerts/${id}/toggle`, { method: 'POST' })
  }

  // Export endpoints
  async exportCSV(
    type: 'ohlc' | 'ticks' | 'analytics' | 'backtest',
    symbol?: string,
    timeframe: Timeframe = '1m'
  ): Promise<Blob> {
    const params = new URLSearchParams({
      type,
      timeframe,
    })
    if (symbol) params.append('symbol', symbol)

    const response = await fetch(`${this.baseUrl}/api/export/csv?${params}`)
    if (!response.ok) {
      throw new Error('Export failed')
    }
    return response.blob()
  }

  async getStatsTable(
    timeframe: Timeframe = '1m',
    intervals: number = 60
  ): Promise<{
    columns: string[]
    rows: Record<string, any>[]
    count: number
  }> {
    const params = new URLSearchParams({
      timeframe,
      intervals: intervals.toString(),
    })
    return this.fetch(`/api/export/stats-table?${params}`)
  }
}

export const api = new ApiClient()
export default api

