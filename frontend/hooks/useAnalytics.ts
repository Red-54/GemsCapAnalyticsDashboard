'use client'

import { useState, useCallback, useEffect } from 'react'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import type {
  AnalyticsSummary,
  HedgeRatioResult,
  SpreadResult,
  ADFTestResult,
  CorrelationResult,
  BacktestResult,
  TimeSeriesData,
  OHLC,
} from '@/types'

interface UseAnalyticsOptions {
  autoFetch?: boolean
  fetchInterval?: number
}

export function useAnalyticsData(options: UseAnalyticsOptions = {}) {
  const { autoFetch = true, fetchInterval = 5000 } = options

  const { timeframe, window, regressionMethod, setAnalytics, setBacktestResult, setCandles } = useStore()
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalyticsSummary = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const summary = await api.getAnalyticsSummary(window, timeframe)
      setAnalytics(summary)
      return summary
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to fetch analytics'
      setError(message)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, timeframe, setAnalytics])

  const fetchBacktest = useCallback(async (
    entryThreshold = 2.0,
    exitThreshold = 0.0,
    dataPoints = 500
  ) => {
    try {
      setLoading(true)
      setError(null)
      const result = await api.runBacktest(window, entryThreshold, exitThreshold, timeframe, dataPoints)
      setBacktestResult(result)
      return result
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to run backtest'
      setError(message)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, timeframe, setBacktestResult])

  const fetchOHLC = useCallback(async (symbol: string, limit = 500) => {
    try {
      const candles = await api.getOHLC(symbol, timeframe, limit)
      setCandles(symbol, candles)
      return candles
    } catch (e) {
      console.error(`Failed to fetch OHLC for ${symbol}:`, e)
      return []
    }
  }, [timeframe, setCandles])

  const fetchTimeSeries = useCallback(async (dataPoints = 500): Promise<TimeSeriesData | null> => {
    try {
      return await api.getTimeSeries(window, timeframe, dataPoints)
    } catch (e) {
      console.error('Failed to fetch time series:', e)
      return null
    }
  }, [window, timeframe])

  // Auto-fetch on mount and interval
  useEffect(() => {
    if (!autoFetch) return

    // Initial fetch
    fetchAnalyticsSummary()
    fetchOHLC('btcusdt')
    fetchOHLC('ethusdt')

    // Set up interval
    const interval = setInterval(() => {
      fetchAnalyticsSummary()
    }, fetchInterval)

    return () => clearInterval(interval)
  }, [autoFetch, fetchInterval, fetchAnalyticsSummary, fetchOHLC])

  return {
    loading,
    error,
    fetchAnalyticsSummary,
    fetchBacktest,
    fetchOHLC,
    fetchTimeSeries,
  }
}

export function useHedgeRatio() {
  const { window, regressionMethod, timeframe } = useStore()
  const [data, setData] = useState<HedgeRatioResult | null>(null)
  const [loading, setLoading] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api.getHedgeRatio(regressionMethod, window, timeframe)
      setData(result)
      return result
    } catch (e) {
      console.error('Failed to fetch hedge ratio:', e)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, regressionMethod, timeframe])

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      return await api.getAllHedgeRatios(window, timeframe)
    } catch (e) {
      console.error('Failed to fetch all hedge ratios:', e)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, timeframe])

  return { data, loading, fetch, fetchAll }
}

export function useADFTest() {
  const { window, timeframe } = useStore()
  const [data, setData] = useState<ADFTestResult | null>(null)
  const [loading, setLoading] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api.getADFTest(window, timeframe)
      setData(result)
      return result
    } catch (e) {
      console.error('Failed to fetch ADF test:', e)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, timeframe])

  return { data, loading, fetch }
}

export function useCorrelation() {
  const { window, timeframe } = useStore()
  const [data, setData] = useState<CorrelationResult | null>(null)
  const [loading, setLoading] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api.getCorrelation(window, timeframe)
      setData(result)
      return result
    } catch (e) {
      console.error('Failed to fetch correlation:', e)
      return null
    } finally {
      setLoading(false)
    }
  }, [window, timeframe])

  return { data, loading, fetch }
}

