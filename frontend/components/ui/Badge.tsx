'use client'

import { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface BadgeProps {
  children: ReactNode
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'gradient' | 'neon'
  size?: 'sm' | 'md' | 'lg'
  pulse?: boolean
  glow?: boolean
  className?: string
}

const variantClasses = {
  default: 'bg-white/10 text-text-primary border-white/20',
  success: 'bg-success/20 text-success border-success/30',
  danger: 'bg-danger/20 text-danger border-danger/30',
  warning: 'bg-warning/20 text-warning border-warning/30',
  info: 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/30',
  gradient: 'bg-gradient-to-r from-accent-cyan to-accent-purple text-white border-transparent',
  neon: 'bg-transparent text-accent-cyan border-accent-cyan',
}

const glowClasses = {
  default: '',
  success: 'shadow-[0_0_10px_rgba(34,197,94,0.3)]',
  danger: 'shadow-[0_0_10px_rgba(239,68,68,0.3)]',
  warning: 'shadow-[0_0_10px_rgba(245,158,11,0.3)]',
  info: 'shadow-[0_0_10px_rgba(0,212,255,0.3)]',
  gradient: 'shadow-[0_0_15px_rgba(0,212,255,0.3),0_0_15px_rgba(168,85,247,0.2)]',
  neon: 'shadow-[0_0_10px_rgba(0,212,255,0.4),inset_0_0_10px_rgba(0,212,255,0.1)]',
}

const sizeClasses = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-3 py-1 text-sm',
  lg: 'px-4 py-1.5 text-base',
}

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  pulse = false,
  glow = false,
  className,
}: BadgeProps) {
  return (
    <motion.span
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      className={cn(
        'inline-flex items-center gap-1.5 font-semibold rounded-full border',
        'transition-all duration-300',
        variantClasses[variant],
        sizeClasses[size],
        glow && glowClasses[variant],
        className
      )}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span
            className={cn(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              {
                'bg-success': variant === 'success',
                'bg-danger': variant === 'danger',
                'bg-warning': variant === 'warning',
                'bg-accent-cyan': variant === 'info' || variant === 'default' || variant === 'neon',
                'bg-white': variant === 'gradient',
              }
            )}
          />
          <span
            className={cn('relative inline-flex rounded-full h-2 w-2', {
              'bg-success': variant === 'success',
              'bg-danger': variant === 'danger',
              'bg-warning': variant === 'warning',
              'bg-accent-cyan': variant === 'info' || variant === 'default' || variant === 'neon',
              'bg-white': variant === 'gradient',
            })}
          />
        </span>
      )}
      {children}
    </motion.span>
  )
}

interface StatusBadgeProps {
  status: 'connected' | 'disconnected' | 'connecting'
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig = {
    connected: { variant: 'success' as const, label: 'Live', pulse: true, glow: true },
    disconnected: { variant: 'danger' as const, label: 'Disconnected', pulse: false, glow: true },
    connecting: { variant: 'warning' as const, label: 'Connecting...', pulse: true, glow: false },
  }

  const config = statusConfig[status]

  return (
    <Badge 
      variant={config.variant} 
      pulse={config.pulse} 
      glow={config.glow}
      size="sm" 
      className={className}
    >
      {config.label}
    </Badge>
  )
}

interface SignalBadgeProps {
  signal: 'long' | 'short' | 'neutral'
  strength?: number
  className?: string
}

export function SignalBadge({ signal, strength, className }: SignalBadgeProps) {
  const signalConfig = {
    long: { variant: 'success' as const, label: 'LONG', glow: true },
    short: { variant: 'danger' as const, label: 'SHORT', glow: true },
    neutral: { variant: 'default' as const, label: 'NEUTRAL', glow: false },
  }

  const config = signalConfig[signal]

  return (
    <motion.div
      initial={{ scale: 0.9, y: 5 }}
      animate={{ scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      className={className}
    >
      <Badge variant={config.variant} glow={config.glow} size="lg" className="font-bold tracking-wider">
        {config.label}
        {strength !== undefined && strength !== 0 && (
          <span className="ml-1 opacity-70 font-mono">({strength.toFixed(2)})</span>
        )}
      </Badge>
    </motion.div>
  )
}

// New: Animated Count Badge
interface CountBadgeProps {
  count: number
  variant?: 'default' | 'success' | 'danger' | 'info'
  max?: number
  className?: string
}

export function CountBadge({ count, variant = 'info', max = 99, className }: CountBadgeProps) {
  const displayCount = count > max ? `${max}+` : count

  return (
    <motion.span
      key={count}
      initial={{ scale: 1.3 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
      className={cn(
        'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5',
        'text-xs font-bold rounded-full',
        variantClasses[variant],
        glowClasses[variant],
        className
      )}
    >
      {displayCount}
    </motion.span>
  )
}
