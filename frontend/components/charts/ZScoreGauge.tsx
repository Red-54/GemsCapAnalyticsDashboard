'use client'

import { useMemo, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import { Card, CardHeader } from '@/components/ui/Card'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { ApexOptions } from 'apexcharts'

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false })

export function ZScoreGauge() {
  const { analytics, timeframe, window } = useStore()
  const [loading, setLoading] = useState(false)
  const [localZScore, setLocalZScore] = useState<number | null>(null)
  
  // Get z-score from store or local state
  const zscore = localZScore !== null ? localZScore : (analytics.zscore || 0)
  
  // Calculate signal from z-score
  const calculateSignal = (z: number): 'long' | 'short' | 'neutral' => {
    if (z > 2) return 'short'  // Z-score > 2: expect reversion down, short the spread
    if (z < -2) return 'long'  // Z-score < -2: expect reversion up, long the spread
    return 'neutral'
  }

  // Fetch z-score data
  useEffect(() => {
    const fetchZScore = async () => {
      setLoading(true)
      try {
        const result = await api.getZScore(window, timeframe)
        const calculatedSignal = result.signal || calculateSignal(result.zscore)
        setLocalZScore(result.zscore)
        // Also update store
        useStore.getState().updateAnalytics({ 
          zscore: result.zscore,
          signal: calculatedSignal,
          signal_strength: result.signal_strength || Math.abs(result.zscore)
        })
      } catch (e) {
        console.error('Failed to fetch z-score:', e)
      } finally {
        setLoading(false)
      }
    }

    fetchZScore()
    const interval = setInterval(fetchZScore, 5000) // Refresh every 5 seconds
    return () => clearInterval(interval)
  }, [timeframe, window])

  // Normalize z-score to 0-100 for gauge
  const normalizedValue = useMemo(() => {
    // Map -3 to +3 z-score range to 0-100
    const clamped = Math.max(-3, Math.min(3, zscore))
    return ((clamped + 3) / 6) * 100
  }, [zscore])

  const getColor = (value: number) => {
    const absZ = Math.abs(zscore)
    if (absZ > 2) return '#ef4444' // Red - extreme
    if (absZ > 1.5) return '#f59e0b' // Orange - warning
    if (absZ > 1) return '#00d4ff' // Cyan - moderate
    return '#22c55e' // Green - safe
  }

  const chartOptions: ApexOptions = useMemo(() => ({
    chart: {
      type: 'radialBar',
      height: 280,
      background: 'transparent',
      sparkline: { enabled: false },
    },
    plotOptions: {
      radialBar: {
        startAngle: -135,
        endAngle: 135,
        hollow: {
          size: '65%',
          background: 'transparent',
        },
        track: {
          background: 'rgba(255, 255, 255, 0.1)',
          strokeWidth: '100%',
        },
        dataLabels: {
          name: {
            show: true,
            offsetY: -10,
            color: '#94a3b8',
            fontSize: '12px',
          },
          value: {
            show: true,
            fontSize: '28px',
            fontFamily: 'JetBrains Mono, monospace',
            fontWeight: 600,
            color: getColor(normalizedValue),
            offsetY: 5,
            formatter: () => zscore.toFixed(2),
          },
        },
      },
    },
    fill: {
      type: 'gradient',
      gradient: {
        shade: 'dark',
        type: 'horizontal',
        colorStops: [
          { offset: 0, color: '#22c55e', opacity: 1 },
          { offset: 33, color: '#00d4ff', opacity: 1 },
          { offset: 66, color: '#f59e0b', opacity: 1 },
          { offset: 100, color: '#ef4444', opacity: 1 },
        ],
      },
    },
    stroke: {
      lineCap: 'round',
    },
    labels: ['Z-Score'],
  }), [zscore, normalizedValue])

  // Calculate signal from current z-score (always calculate from actual z-score value)
  const signal = useMemo(() => {
    return calculateSignal(zscore)
  }, [zscore])
  
  const signalStrength = analytics.signal_strength || Math.abs(zscore)

  // Determine current zone
  const getCurrentZone = (z: number): string => {
    if (z < -2) return 'Long zone'
    if (z > 2) return 'Short zone'
    return 'Neutral zone'
  }

  const currentZone = getCurrentZone(zscore)

  return (
    <Card className="relative overflow-hidden">
      <CardHeader>Z-SCORE MONITOR</CardHeader>
      <div className="px-4 pb-2">
        <p className="text-xs text-text-secondary mb-4">Current spread deviation metric</p>
      </div>

      <div className="relative h-[200px] flex items-center justify-center">
        {loading && localZScore === null ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-8 h-8 mx-auto mb-2 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
              <p className="text-xs text-text-secondary">Loading...</p>
            </div>
          </div>
        ) : (
          <Chart
            options={chartOptions}
            series={[normalizedValue]}
            type="radialBar"
            height={200}
          />
        )}

        {/* Zone labels */}
        <div className="absolute bottom-2 left-0 right-0 flex justify-between px-6 text-xs text-text-secondary">
          <span className="text-success">Long</span>
          <span className="text-text-muted">Neutral</span>
          <span className="text-danger">Short</span>
        </div>
      </div>

      {/* Threshold zones */}
      <div className="px-4 pb-4">
        <div className="text-xs text-text-secondary mb-2 font-semibold uppercase tracking-wider">
          THRESHOLD ZONES
        </div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className={cn(
            'px-3 py-2 rounded-lg text-center text-xs border',
            signal === 'long' 
              ? 'bg-success/20 text-success border-success/30' 
              : 'bg-white/5 text-text-secondary border-white/10'
          )}>
            <div className="font-semibold mb-1">Long</div>
            <div className="text-xs opacity-75">Z &lt; -2</div>
          </div>
          <div className={cn(
            'px-3 py-2 rounded-lg text-center text-xs border',
            signal === 'neutral' 
              ? 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/30' 
              : 'bg-white/5 text-text-secondary border-white/10'
          )}>
            <div className="font-semibold mb-1">Neutral</div>
            <div className="text-xs opacity-75">-2 ≤ Z ≤ 2</div>
          </div>
          <div className={cn(
            'px-3 py-2 rounded-lg text-center text-xs border',
            signal === 'short' 
              ? 'bg-danger/20 text-danger border-danger/30' 
              : 'bg-white/5 text-text-secondary border-white/10'
          )}>
            <div className="font-semibold mb-1">Short</div>
            <div className="text-xs opacity-75">Z &gt; 2</div>
          </div>
        </div>

        {/* Current value */}
        <div className="text-xs text-text-secondary text-center">
          Current: <span className="font-mono font-semibold text-text-primary">{zscore.toFixed(2)}</span> ({currentZone})
        </div>
      </div>
    </Card>
  )
}

export function MiniZScoreIndicator() {
  const { analytics, timeframe, window } = useStore()
  const [localZScore, setLocalZScore] = useState<number | null>(null)
  
  // Calculate signal from z-score
  const calculateSignal = (z: number): 'long' | 'short' | 'neutral' => {
    if (z > 2) return 'short'
    if (z < -2) return 'long'
    return 'neutral'
  }

  // Fetch z-score data
  useEffect(() => {
    const fetchZScore = async () => {
      try {
        const result = await api.getZScore(window, timeframe)
        const calculatedSignal = result.signal || calculateSignal(result.zscore)
        setLocalZScore(result.zscore)
        useStore.getState().updateAnalytics({ 
          zscore: result.zscore,
          signal: calculatedSignal,
          signal_strength: result.signal_strength || Math.abs(result.zscore)
        })
      } catch (e) {
        console.error('Failed to fetch z-score:', e)
      }
    }

    fetchZScore()
    const interval = setInterval(fetchZScore, 5000)
    return () => clearInterval(interval)
  }, [timeframe, window])
  
  const zscore = localZScore !== null ? localZScore : (analytics.zscore || 0)
  
  const absZ = Math.abs(zscore)
  const color = absZ > 2 ? 'text-danger' : absZ > 1.5 ? 'text-warning' : absZ > 1 ? 'text-accent-cyan' : 'text-success'
  
  // Position on the scale (0-100)
  const position = Math.min(Math.max((zscore + 3) / 6 * 100, 0), 100)

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-sm text-text-secondary">Z-Score</span>
        <span className={cn('font-mono text-lg font-semibold', color)}>
          {zscore.toFixed(2)}
        </span>
      </div>
      
      <div className="relative h-2 rounded-full bg-gradient-to-r from-success via-accent-cyan via-warning to-danger overflow-hidden">
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-lg border-2 border-bg-primary"
          animate={{ left: `calc(${position}% - 6px)` }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        />
      </div>
      
      <div className="flex justify-between text-xs text-text-muted">
        <span>-3</span>
        <span>0</span>
        <span>+3</span>
      </div>
    </div>
  )
}

