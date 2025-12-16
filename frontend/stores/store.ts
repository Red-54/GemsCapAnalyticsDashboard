import { create } from 'zustand'
import type {
  Prices,
  AnalyticsSummary,
  Alert,
  AlertTrigger,
  Timeframe,
  RegressionMethod,
  OHLC,
  BacktestResult,
} from '@/types'

interface DashboardState {
  // Connection state
  isConnected: boolean
  setConnected: (connected: boolean) => void

  // Settings
  timeframe: Timeframe
  setTimeframe: (tf: Timeframe) => void
  window: number
  setWindow: (w: number) => void
  regressionMethod: RegressionMethod
  setRegressionMethod: (m: RegressionMethod) => void

  // Real-time data
  prices: Prices
  updatePrice: (symbol: string, price: number, timestamp: number) => void
  setPrices: (prices: Prices) => void

  // Analytics
  analytics: Partial<AnalyticsSummary>
  setAnalytics: (analytics: Partial<AnalyticsSummary>) => void
  updateAnalytics: (updates: Partial<AnalyticsSummary>) => void

  // OHLC data
  btcCandles: OHLC[]
  ethCandles: OHLC[]
  addCandle: (symbol: string, candle: OHLC) => void
  setCandles: (symbol: string, candles: OHLC[]) => void

  // Backtest
  backtestResult: BacktestResult | null
  setBacktestResult: (result: BacktestResult | null) => void

  // Alerts
  alerts: Alert[]
  setAlerts: (alerts: Alert[]) => void
  addAlert: (alert: Alert) => void
  removeAlert: (id: number) => void
  updateAlert: (id: number, updates: Partial<Alert>) => void

  // Triggered alerts (notifications)
  triggeredAlerts: AlertTrigger[]
  addTriggeredAlert: (alert: AlertTrigger) => void
  clearTriggeredAlerts: () => void
  dismissTriggeredAlert: (index: number) => void

  // UI state
  showSettings: boolean
  toggleSettings: () => void
  showAlertModal: boolean
  setShowAlertModal: (show: boolean) => void
}

export const useStore = create<DashboardState>((set, get) => ({
  // Connection state
  isConnected: false,
  setConnected: (connected) => set({ isConnected: connected }),

  // Settings
  timeframe: '1s',
  setTimeframe: (timeframe) => set({ timeframe }),
  window: 100,
  setWindow: (window) => set({ window }),
  regressionMethod: 'ols',
  setRegressionMethod: (regressionMethod) => set({ regressionMethod }),

  // Real-time data
  prices: {},
  updatePrice: (symbol, price, timestamp) =>
    set((state) => ({
      prices: {
        ...state.prices,
        [symbol]: { price, timestamp },
      },
    })),
  setPrices: (prices) => set({ prices }),

  // Analytics
  analytics: {},
  setAnalytics: (analytics) => set({ analytics }),
  updateAnalytics: (updates) =>
    set((state) => ({
      analytics: { ...state.analytics, ...updates },
    })),

  // OHLC data
  btcCandles: [],
  ethCandles: [],
  addCandle: (symbol, candle) =>
    set((state) => {
      const key = symbol.toLowerCase().includes('btc') ? 'btcCandles' : 'ethCandles'
      const candles = state[key]
      // Keep last 500 candles
      const newCandles = [candle, ...candles].slice(0, 500)
      return { [key]: newCandles }
    }),
  setCandles: (symbol, candles) =>
    set(() => {
      const key = symbol.toLowerCase().includes('btc') ? 'btcCandles' : 'ethCandles'
      return { [key]: candles }
    }),

  // Backtest
  backtestResult: null,
  setBacktestResult: (result) => set({ backtestResult: result }),

  // Alerts
  alerts: [],
  setAlerts: (alerts) => set({ alerts }),
  addAlert: (alert) =>
    set((state) => ({ alerts: [...state.alerts, alert] })),
  removeAlert: (id) =>
    set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) })),
  updateAlert: (id, updates) =>
    set((state) => ({
      alerts: state.alerts.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    })),

  // Triggered alerts
  triggeredAlerts: [],
  addTriggeredAlert: (alert) =>
    set((state) => ({
      triggeredAlerts: [alert, ...state.triggeredAlerts].slice(0, 10),
    })),
  clearTriggeredAlerts: () => set({ triggeredAlerts: [] }),
  dismissTriggeredAlert: (index) =>
    set((state) => ({
      triggeredAlerts: state.triggeredAlerts.filter((_, i) => i !== index),
    })),

  // UI state
  showSettings: false,
  toggleSettings: () => set((state) => ({ showSettings: !state.showSettings })),
  showAlertModal: false,
  setShowAlertModal: (show) => set({ showAlertModal: show }),
}))

// Selector hooks for specific state slices
export const usePrices = () => useStore((state) => state.prices)
export const useAnalytics = () => useStore((state) => state.analytics)
export const useAlerts = () => useStore((state) => state.alerts)
export const useSettings = () =>
  useStore((state) => ({
    timeframe: state.timeframe,
    window: state.window,
    regressionMethod: state.regressionMethod,
  }))

