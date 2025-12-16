'use client'

import { useEffect, useState, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus, Activity } from 'lucide-react'
import { cn, formatPrice, formatPercent } from '@/lib/utils'
import { Card, NeonCard } from '@/components/ui/Card'
import { useStore } from '@/stores/store'

interface PriceCardProps {
  symbol: string
  label: string
  decimals?: number
  showSparkline?: boolean
  accentColor?: 'cyan' | 'purple'
}

export function PriceCard({ 
  symbol, 
  label, 
  decimals = 2, 
  showSparkline = true,
  accentColor = 'cyan'
}: PriceCardProps) {
  const { prices, btcCandles, ethCandles } = useStore()
  const priceData = prices[symbol.toLowerCase()]
  const candles = symbol.toLowerCase().includes('btc') ? btcCandles : ethCandles
  
  const [prevPrice, setPrevPrice] = useState<number | null>(null)
  const [priceHistory, setPriceHistory] = useState<number[]>([])
  const [flashClass, setFlashClass] = useState<string>('')
  const [pulseKey, setPulseKey] = useState(0)
  
  const price = priceData?.price ?? 0
  const timestamp = priceData?.timestamp ?? 0

  // Track price changes for flash effect
  useEffect(() => {
    if (prevPrice !== null && price !== prevPrice) {
      setFlashClass(price > prevPrice ? 'flash-up' : 'flash-down')
      setPulseKey(prev => prev + 1)
      const timeout = setTimeout(() => setFlashClass(''), 600)
      return () => clearTimeout(timeout)
    }
    setPrevPrice(price)
    
    // Update history for sparkline
    if (price > 0) {
      setPriceHistory((prev) => {
        const newHistory = [...prev, price]
        return newHistory.slice(-150) // Keep last 150 points
      })
    }
  }, [price, prevPrice])

  const change = useMemo(() => {
    // Prefer candle data for change calculation (change since candle open)
    if (candles.length > 0 && price > 0) {
        const lastCandle = candles[candles.length - 1]
        if (lastCandle && lastCandle.open > 0) {
            return ((price - lastCandle.open) / lastCandle.open) * 100
        }
    }

    // Fallback to local history
    if (priceHistory.length < 2) return 0
    const firstPrice = priceHistory[0]
    return firstPrice > 0 ? ((price - firstPrice) / firstPrice) * 100 : 0
  }, [price, priceHistory, candles])
  
  const trend = change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus
  const trendColor = trend === 'up' ? 'text-success' : trend === 'down' ? 'text-danger' : 'text-text-secondary'
  const glowColor = trend === 'up' ? 'success' : trend === 'down' ? 'danger' : accentColor

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative"
    >
      {/* Animated border glow card */}
      <div className={cn(
        'relative rounded-2xl p-[1px] overflow-hidden',
        'before:absolute before:inset-0',
        'before:bg-[linear-gradient(135deg,var(--accent-cyan),var(--accent-purple),var(--accent-pink),var(--accent-cyan))]',
        'before:bg-[length:300%_300%]',
        'before:animate-[gradient-border-spin_4s_ease_infinite]',
        'hover:before:animate-[gradient-border-spin_2s_ease_infinite]'
      )}>
        <div className="relative rounded-2xl bg-bg-secondary/95 backdrop-blur-xl p-5 overflow-hidden">
          
          {/* Pulse ring on update */}
          <AnimatePresence>
            {flashClass && (
              <motion.div
                key={pulseKey}
                initial={{ opacity: 0.6, scale: 1 }}
                animate={{ opacity: 0, scale: 1.5 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className={cn(
                  'absolute inset-0 rounded-2xl pointer-events-none',
                  flashClass === 'flash-up' 
                    ? 'bg-success/20 shadow-[inset_0_0_30px_rgba(34,197,94,0.3)]' 
                    : 'bg-danger/20 shadow-[inset_0_0_30px_rgba(239,68,68,0.3)]'
                )}
              />
            )}
          </AnimatePresence>

          {/* Content */}
          <div className="relative z-10">
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className={cn(
                  'w-2 h-2 rounded-full',
                  price > 0 ? 'bg-success animate-pulse' : 'bg-text-secondary'
                )} />
                <span className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
                  {label}
                </span>
              </div>
              <motion.div 
                key={trend}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold',
                  trend === 'up' && 'bg-success/10 text-success',
                  trend === 'down' && 'bg-danger/10 text-danger',
                  trend === 'neutral' && 'bg-white/5 text-text-secondary'
                )}
              >
                <TrendIcon className="w-3 h-3" />
                <span>
                  {change > 0 ? '+' : ''}
                  {Math.abs(change) < 0.01 && change !== 0 ? change.toFixed(4) : change.toFixed(2)}%
                </span>
              </motion.div>
            </div>

            {/* Price */}
            <motion.div
              key={price}
              initial={{ opacity: 0.7, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className={cn(
                'text-3xl font-bold font-mono tracking-tight',
                flashClass === 'flash-up' && 'text-success',
                flashClass === 'flash-down' && 'text-danger',
                !flashClass && 'text-text-primary'
              )}
            >
              ${formatPrice(price, decimals)}
            </motion.div>

            {/* Mini sparkline */}
            {showSparkline && priceHistory.length > 2 && (
              <div className="mt-4 h-12 relative">
                <Sparkline data={priceHistory} trend={trend} accentColor={accentColor} />
                
                {/* Sparkline glow effect */}
                <div className={cn(
                  'absolute inset-0 blur-sm opacity-30 pointer-events-none',
                  trend === 'up' && 'bg-gradient-to-t from-success/20 to-transparent',
                  trend === 'down' && 'bg-gradient-to-t from-danger/20 to-transparent',
                  trend === 'neutral' && `bg-gradient-to-t from-accent-${accentColor}/10 to-transparent`
                )} />
              </div>
            )}
            
            {/* No data state */}
            {price === 0 && (
              <div className="mt-4 flex items-center gap-2 text-text-secondary text-sm">
                <Activity className="w-4 h-4 animate-pulse" />
                <span>Waiting for data...</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

interface SparklineProps {
  data: number[]
  trend: 'up' | 'down' | 'neutral'
  accentColor: 'cyan' | 'purple'
}

function Sparkline({ data, trend, accentColor }: SparklineProps) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * 100
    const y = 100 - ((value - min) / range) * 80 - 10 // 10% padding top/bottom
    return `${x},${y}`
  }).join(' ')

  const strokeColor = trend === 'up' ? '#22c55e' : trend === 'down' ? '#ef4444' : accentColor === 'cyan' ? '#00d4ff' : '#a855f7'
  const gradientId = `sparkline-gradient-${Math.random().toString(36).substr(2, 9)}`

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Fill area */}
      <polygon
        points={`0,100 ${points} 100,100`}
        fill={`url(#${gradientId})`}
      />
      
      {/* Glow line */}
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#glow)"
        opacity="0.5"
      />
      
      {/* Main line */}
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      
      {/* End dot */}
      <circle
        cx="100"
        cy={data.length > 0 ? 100 - ((data[data.length - 1] - min) / range) * 80 - 10 : 50}
        r="4"
        fill={strokeColor}
        filter="url(#glow)"
      />
    </svg>
  )
}

export function PriceCardsRow() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <PriceCard symbol="btcusdt" label="BTC/USDT" decimals={2} accentColor="cyan" />
      <PriceCard symbol="ethusdt" label="ETH/USDT" decimals={2} accentColor="purple" />
    </div>
  )
}
