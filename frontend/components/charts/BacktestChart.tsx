'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Play, TrendingUp, TrendingDown, Target, Award } from 'lucide-react'
import { Card, CardHeader, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Slider, Input } from '@/components/ui/Select'
import { useStore } from '@/stores/store'
import { useAnalyticsData } from '@/hooks/useAnalytics'
import { cn, formatPrice, formatPercent } from '@/lib/utils'

export function BacktestPanel() {
  const { backtestResult, setBacktestResult } = useStore()
  const { fetchBacktest } = useAnalyticsData({ autoFetch: false })
  
  const [entryThreshold, setEntryThreshold] = useState(2.0)
  const [exitThreshold, setExitThreshold] = useState(0.0)
  const [dataPoints, setDataPoints] = useState(500)
  const [loading, setLoading] = useState(false)

  const handleRunBacktest = async () => {
    setLoading(true)
    try {
      await fetchBacktest(entryThreshold, exitThreshold, dataPoints)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader
        action={
          <Button
            onClick={handleRunBacktest}
            loading={loading}
            size="sm"
            icon={<Play className="w-4 h-4" />}
          >
            Run
          </Button>
        }
      >
        Mean Reversion Backtest
      </CardHeader>

      <div className="space-y-4">
        {/* Parameters */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-text-secondary block mb-1">Entry Z</label>
            <input
              type="number"
              value={entryThreshold}
              onChange={(e) => setEntryThreshold(Number(e.target.value))}
              step={0.1}
              min={0.5}
              max={4}
              className="w-full px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm font-mono focus:border-accent-cyan/50 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-text-secondary block mb-1">Exit Z</label>
            <input
              type="number"
              value={exitThreshold}
              onChange={(e) => setExitThreshold(Number(e.target.value))}
              step={0.1}
              min={-2}
              max={2}
              className="w-full px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm font-mono focus:border-accent-cyan/50 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-text-secondary block mb-1">Data Points</label>
            <input
              type="number"
              value={dataPoints}
              onChange={(e) => setDataPoints(Number(e.target.value))}
              step={100}
              min={100}
              max={2000}
              className="w-full px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm font-mono focus:border-accent-cyan/50 focus:outline-none"
            />
          </div>
        </div>

        {/* Results */}
        {backtestResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            {/* Key Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <MetricBox
                label="Total PnL"
                value={formatPrice(backtestResult.total_pnl, 2)}
                trend={backtestResult.total_pnl >= 0 ? 'up' : 'down'}
                icon={<TrendingUp className="w-4 h-4" />}
              />
              <MetricBox
                label="Win Rate"
                value={formatPercent(backtestResult.win_rate * 100, 1)}
                trend={backtestResult.win_rate >= 0.5 ? 'up' : 'down'}
                icon={<Target className="w-4 h-4" />}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white/5 rounded-lg p-2">
                <div className="text-xs text-text-secondary">Trades</div>
                <div className="font-mono font-semibold">{backtestResult.total_trades}</div>
              </div>
              <div className="bg-success/10 rounded-lg p-2">
                <div className="text-xs text-success">Won</div>
                <div className="font-mono font-semibold text-success">{backtestResult.winning_trades}</div>
              </div>
              <div className="bg-danger/10 rounded-lg p-2">
                <div className="text-xs text-danger">Lost</div>
                <div className="font-mono font-semibold text-danger">{backtestResult.losing_trades}</div>
              </div>
            </div>

            {backtestResult.sharpe_ratio !== undefined && backtestResult.sharpe_ratio !== null && (
              <div className="flex items-center justify-between bg-white/5 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-accent-purple" />
                  <span className="text-sm text-text-secondary">Sharpe Ratio</span>
                </div>
                <span className={cn(
                  'font-mono font-semibold',
                  (backtestResult.sharpe_ratio ?? 0) > 1 ? 'text-success' : 
                  (backtestResult.sharpe_ratio ?? 0) > 0 ? 'text-accent-cyan' : 'text-danger'
                )}>
                  {backtestResult.sharpe_ratio?.toFixed(2)}
                </span>
              </div>
            )}

            {/* Current Position */}
            {backtestResult.current_position && (
              <div className={cn(
                'text-center py-2 rounded-lg text-sm font-medium',
                backtestResult.current_position === 'long' ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'
              )}>
                Current Position: {backtestResult.current_position.toUpperCase()}
              </div>
            )}
          </motion.div>
        )}

        {!backtestResult && !loading && (
          <div className="text-center py-6 text-text-secondary text-sm">
            Configure parameters and click Run to see backtest results
          </div>
        )}
      </div>
    </Card>
  )
}

interface MetricBoxProps {
  label: string
  value: string
  trend?: 'up' | 'down'
  icon?: React.ReactNode
}

function MetricBox({ label, value, trend, icon }: MetricBoxProps) {
  return (
    <div className={cn(
      'rounded-lg p-3 border',
      trend === 'up' ? 'bg-success/10 border-success/20' : 
      trend === 'down' ? 'bg-danger/10 border-danger/20' : 
      'bg-white/5 border-white/10'
    )}>
      <div className="flex items-center gap-2 text-text-secondary mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className={cn(
        'font-mono text-lg font-semibold',
        trend === 'up' ? 'text-success' : trend === 'down' ? 'text-danger' : ''
      )}>
        {value}
      </div>
    </div>
  )
}

