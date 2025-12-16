'use client'

import { motion } from 'framer-motion'
import { ArrowUpCircle, ArrowDownCircle, MinusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useStore } from '@/stores/store'

export function SignalIndicator() {
  const analytics = useStore((state) => state.analytics)
  
  const signal = analytics.signal?.toLowerCase() || 'neutral'
  const strength = analytics.signal_strength || 0

  const signalConfig = {
    long: {
      icon: ArrowUpCircle,
      label: 'LONG',
      color: 'text-success',
      bgColor: 'bg-success/20',
      borderColor: 'border-success/30',
      glowColor: 'shadow-glow-success',
      action: 'Buy the spread',
      strategy: '• Buy ETH, Sell BTC (hedged)',
    },
    short: {
      icon: ArrowDownCircle,
      label: 'SHORT',
      color: 'text-danger',
      bgColor: 'bg-danger/20',
      borderColor: 'border-danger/30',
      glowColor: 'shadow-glow-danger',
      action: 'Sell the spread',
      strategy: '• Sell ETH, Buy BTC (hedged)',
    },
    neutral: {
      icon: MinusCircle,
      label: 'NEUTRAL',
      color: 'text-text-secondary',
      bgColor: 'bg-white/5',
      borderColor: 'border-white/10',
      glowColor: '',
      action: 'No action',
      strategy: '',
    },
  }

  const config = signalConfig[signal as keyof typeof signalConfig] || signalConfig.neutral
  const Icon = config.icon

  return (
    <Card 
      className={cn(
        'relative overflow-hidden transition-all duration-500',
        config.borderColor,
        signal !== 'neutral' && config.glowColor
      )}
    >
      <CardHeader
        action={
          signal !== 'neutral' && (
            <Badge variant="warning" size="sm">
              ACTION REQUIRED
            </Badge>
          )
        }
      >
        TRADING SIGNAL
      </CardHeader>

      {/* Background pulse for active signals */}
      {signal !== 'neutral' && (
        <motion.div
          className={cn('absolute inset-0', config.bgColor)}
          animate={{ opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      <div className="relative z-10 p-4">
        <div className="flex items-center gap-3 mb-4">
          <motion.div
            animate={signal !== 'neutral' ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Icon className={cn('w-10 h-10', config.color)} />
          </motion.div>
          
          <div>
            <motion.div
              key={signal}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn('text-3xl font-bold tracking-wider', config.color)}
            >
              {config.label}
            </motion.div>
            <div className="text-sm text-text-secondary mt-1">
              Confidence: {strength.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Action button */}
        <Button
          variant={signal === 'neutral' ? 'secondary' : signal === 'long' ? 'success' : 'danger'}
          className="w-full mb-3"
          disabled={signal === 'neutral'}
        >
          {config.action}
        </Button>

        {/* Strategy */}
        {config.strategy && (
          <div className="text-xs text-text-secondary">
            Strategy:
            <div className="mt-1">{config.strategy}</div>
          </div>
        )}
      </div>
    </Card>
  )
}

