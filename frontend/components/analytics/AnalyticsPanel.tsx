'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { 
  TrendingUp, 
  Activity, 
  BarChart2, 
  Percent, 
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw
} from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import { cn, formatNumber } from '@/lib/utils'
import type { ADFTestResult } from '@/types'

export function AnalyticsPanel() {
  const analytics = useStore((state) => state.analytics)
  const { window: rollingWindow, regressionMethod, timeframe } = useStore()
  const [adfResult, setAdfResult] = useState<ADFTestResult | null>(null)
  const [loading, setLoading] = useState(false)

  const runADFTest = async () => {
    setLoading(true)
    try {
      const result = await api.getADFTest(rollingWindow, timeframe)
      setAdfResult(result)
    } catch (e) {
      console.error('ADF test failed:', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        Analytics Summary
      </CardHeader>

      <div className="space-y-4">
        {/* Hedge Ratio */}
        <StatRow
          icon={<TrendingUp className="w-4 h-4 text-accent-cyan" />}
          label="Hedge Ratio (β)"
          value={analytics.hedge_ratio?.toFixed(6) || '—'}
          subValue={`Method: ${regressionMethod.toUpperCase()}`}
        />

        {/* R-Squared */}
        <StatRow
          icon={<BarChart2 className="w-4 h-4 text-accent-purple" />}
          label="R-Squared"
          value={analytics.r_squared?.toFixed(4) || '—'}
          badge={
            analytics.r_squared !== undefined ? (
              <Badge 
                variant={analytics.r_squared > 0.8 ? 'success' : analytics.r_squared > 0.5 ? 'warning' : 'danger'} 
                size="sm"
              >
                {analytics.r_squared > 0.8 ? 'Strong' : analytics.r_squared > 0.5 ? 'Moderate' : 'Weak'}
              </Badge>
            ) : null
          }
        />

        {/* Correlation */}
        <StatRow
          icon={<Activity className="w-4 h-4 text-success" />}
          label="Correlation"
          value={analytics.correlation?.toFixed(4) || '—'}
        />

        {/* Spread Stats */}
        <div className="grid grid-cols-2 gap-2">
          <MiniStat label="Spread Mean" value={analytics.spread_mean?.toFixed(4) || '—'} />
          <MiniStat label="Spread Std" value={analytics.spread_std?.toFixed(4) || '—'} />
        </div>

        {/* ADF Test Section */}
        <div className="border-t border-white/10 pt-4 mt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Percent className="w-4 h-4 text-warning" />
              <span className="text-sm text-text-secondary">ADF Test (Stationarity)</span>
            </div>
            <Button
              onClick={runADFTest}
              loading={loading}
              variant="ghost"
              size="sm"
              icon={<RefreshCw className="w-3 h-3" />}
            >
              Test
            </Button>
          </div>

          {adfResult ? (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-text-secondary">p-value:</span>
                <span className={cn(
                  'font-mono text-sm',
                  adfResult.p_value < 0.05 ? 'text-success' : 'text-danger'
                )}>
                  {adfResult.p_value.toFixed(4)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-text-secondary">Stationary:</span>
                <div className="flex items-center gap-1">
                  {adfResult.is_stationary ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-success" />
                      <span className="text-success text-sm">Yes</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-danger" />
                      <span className="text-danger text-sm">No</span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-xs text-text-muted">
                Test stat: {adfResult.test_statistic.toFixed(4)} | 
                5% critical: {adfResult.critical_values['5%'].toFixed(4)}
              </div>
            </motion.div>
          ) : (
            <div className="text-sm text-text-muted text-center py-2">
              Click Test to check spread stationarity
            </div>
          )}
        </div>

        {/* Update timestamp */}
        {analytics.timestamp && (
          <div className="flex items-center gap-2 text-xs text-text-muted pt-2 border-t border-white/10">
            <Clock className="w-3 h-3" />
            Updated: {new Date(analytics.timestamp).toLocaleTimeString()}
          </div>
        )}
      </div>
    </Card>
  )
}

interface StatRowProps {
  icon: React.ReactNode
  label: string
  value: string
  subValue?: string
  badge?: React.ReactNode
}

function StatRow({ icon, label, value, subValue, badge }: StatRowProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        {icon}
        <div>
          <span className="text-sm text-text-secondary">{label}</span>
          {subValue && <div className="text-xs text-text-muted">{subValue}</div>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-mono text-sm">{value}</span>
        {badge}
      </div>
    </div>
  )
}

interface MiniStatProps {
  label: string
  value: string
}

function MiniStat({ label, value }: MiniStatProps) {
  return (
    <div className="bg-white/5 rounded-lg p-2 text-center">
      <div className="text-xs text-text-muted">{label}</div>
      <div className="font-mono text-sm">{value}</div>
    </div>
  )
}

export function CompactAnalytics() {
  const analytics = useStore((state) => state.analytics)

  const stats = [
    { label: 'β', value: analytics.hedge_ratio?.toFixed(4) || '—' },
    { label: 'R²', value: analytics.r_squared?.toFixed(3) || '—' },
    { label: 'ρ', value: analytics.correlation?.toFixed(3) || '—' },
    { label: 'Z', value: analytics.zscore?.toFixed(2) || '—' },
  ]

  return (
    <div className="flex items-center gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className="text-center">
          <div className="text-xs text-text-muted">{stat.label}</div>
          <div className="font-mono text-sm font-medium">{stat.value}</div>
        </div>
      ))}
    </div>
  )
}

