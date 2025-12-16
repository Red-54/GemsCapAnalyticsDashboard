'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Activity, TrendingUp, TrendingDown } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

export function CorrelationCard() {
  const { analytics, timeframe, window } = useStore()
  const [localCorr, setLocalCorr] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  // Fetch correlation data
  useEffect(() => {
    const fetchCorrelation = async () => {
      setLoading(true)
      try {
        const result = await api.getCorrelation(window, timeframe)
        setLocalCorr(result.pearson_correlation)
        useStore.getState().updateAnalytics({ 
          correlation: result.pearson_correlation 
        })
      } catch (e) {
        console.error('Failed to fetch correlation:', e)
      } finally {
        setLoading(false)
      }
    }

    fetchCorrelation()
    const interval = setInterval(fetchCorrelation, 5000)
    return () => clearInterval(interval)
  }, [timeframe, window])

  const correlation = localCorr !== null ? localCorr : (analytics.correlation || 0)
  const absCorr = Math.abs(correlation)
  
  const strength = absCorr > 0.8 ? 'Strong' : absCorr > 0.5 ? 'Moderate' : 'Weak'
  const variant = absCorr > 0.8 ? 'success' : absCorr > 0.5 ? 'info' : 'warning'
  const trend = correlation > 0 ? 'up' : correlation < 0 ? 'down' : 'neutral'
  
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Activity

  return (
    <Card className="relative overflow-hidden">
      <div className="stat-label mb-3 flex items-center gap-2">
        <Activity className="w-4 h-4 text-accent-purple" />
        Correlation
      </div>

      {loading && localCorr === null ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-6 h-6 border-2 border-accent-purple/30 border-t-accent-purple rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <motion.div
              key={correlation}
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2"
            >
              <TrendIcon className={cn(
                'w-6 h-6',
                trend === 'up' && 'text-success',
                trend === 'down' && 'text-danger',
                trend === 'neutral' && 'text-text-secondary'
              )} />
              <span className={cn(
                'text-2xl font-bold font-mono',
                correlation > 0 ? 'text-success' : correlation < 0 ? 'text-danger' : 'text-text-secondary'
              )}>
                {correlation >= 0 ? '+' : ''}{correlation.toFixed(3)}
              </span>
            </motion.div>
            <Badge variant={variant} size="sm">
              {strength}
            </Badge>
          </div>

          {/* Correlation bar */}
          <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className={cn(
                'h-full rounded-full',
                correlation >= 0 
                  ? 'bg-gradient-to-r from-accent-purple to-accent-cyan'
                  : 'bg-gradient-to-r from-accent-pink to-accent-purple'
              )}
              initial={{ width: 0 }}
              animate={{ width: `${absCorr * 100}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>

          <div className="flex justify-between text-xs text-text-secondary mt-2">
            <span>-1</span>
            <span>0</span>
            <span>+1</span>
          </div>
        </>
      )}
    </Card>
  )
}

