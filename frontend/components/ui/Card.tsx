'use client'

import { ReactNode, forwardRef } from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/utils'

interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode
  variant?: 'default' | 'glow' | 'gradient' | 'neon' | 'animated'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  hover?: boolean
  pulse?: boolean
  className?: string
}

const paddingClasses = {
  none: '',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-6',
}

export function Card({
  children,
  variant = 'default',
  padding = 'md',
  hover = true,
  pulse = false,
  className,
  ...props
}: CardProps) {
  const baseClasses = cn(
    'relative rounded-2xl backdrop-blur-xl border transition-all duration-300',
    paddingClasses[padding],
    {
      // Default variant
      'bg-white/[0.03] border-white/10 shadow-card': variant === 'default',
      // Glow variant
      'bg-white/[0.03] border-accent-cyan/20 shadow-glow-cyan': variant === 'glow',
      // Gradient variant
      'bg-gradient-card border-white/10 shadow-card': variant === 'gradient',
      // Neon variant - animated border glow
      'bg-bg-secondary/80 glow-animated': variant === 'neon',
      // Animated border variant
      'card-glow bg-bg-secondary/90': variant === 'animated',
      // Hover effects
      'hover:bg-white/[0.05] hover:border-white/20 hover:shadow-card-hover hover:-translate-y-0.5': hover && variant !== 'animated',
      'hover:scale-[1.01]': hover && variant === 'animated',
      // Pulse effect
      'data-pulse': pulse,
    },
    className
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={baseClasses}
      {...props}
    >
      {children}
    </motion.div>
  )
}

interface CardHeaderProps {
  children: ReactNode
  className?: string
  action?: ReactNode
  icon?: ReactNode
}

export function CardHeader({ children, className, action, icon }: CardHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between mb-4', className)}>
      <div className="flex items-center gap-2">
        {icon && (
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 text-accent-cyan">
            {icon}
          </div>
        )}
        <h3 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
          {children}
        </h3>
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}

interface CardContentProps {
  children: ReactNode
  className?: string
}

export function CardContent({ children, className }: CardContentProps) {
  return <div className={cn('', className)}>{children}</div>
}

interface AnimatedBorderCardProps {
  children: ReactNode
  className?: string
  innerClassName?: string
}

export function AnimatedBorderCard({ children, className, innerClassName }: AnimatedBorderCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className={cn(
        'relative rounded-2xl p-[1px] overflow-hidden',
        'before:absolute before:inset-0',
        'before:bg-[linear-gradient(135deg,var(--accent-cyan),var(--accent-purple),var(--accent-pink),var(--accent-cyan))]',
        'before:bg-[length:300%_300%]',
        'before:animate-[gradient-border-spin_4s_ease_infinite]',
        className
      )}
    >
      <div className={cn(
        'relative rounded-2xl bg-bg-secondary/95 backdrop-blur-xl p-5',
        'transition-all duration-300',
        innerClassName
      )}>
        {children}
      </div>
    </motion.div>
  )
}

interface GlowCardProps {
  children: ReactNode
  glowColor?: 'cyan' | 'purple' | 'success' | 'danger' | 'multi'
  intensity?: 'low' | 'medium' | 'high'
  animated?: boolean
  className?: string
}

export function GlowCard({ 
  children, 
  glowColor = 'cyan', 
  intensity = 'medium',
  animated = false,
  className 
}: GlowCardProps) {
  const glowClasses = {
    cyan: {
      low: 'border-accent-cyan/20 shadow-[0_0_15px_rgba(0,212,255,0.1)]',
      medium: 'border-accent-cyan/30 shadow-[0_0_20px_rgba(0,212,255,0.15),0_0_40px_rgba(0,212,255,0.05)]',
      high: 'border-accent-cyan/40 shadow-[0_0_30px_rgba(0,212,255,0.25),0_0_60px_rgba(0,212,255,0.1)]',
    },
    purple: {
      low: 'border-accent-purple/20 shadow-[0_0_15px_rgba(168,85,247,0.1)]',
      medium: 'border-accent-purple/30 shadow-[0_0_20px_rgba(168,85,247,0.15),0_0_40px_rgba(168,85,247,0.05)]',
      high: 'border-accent-purple/40 shadow-[0_0_30px_rgba(168,85,247,0.25),0_0_60px_rgba(168,85,247,0.1)]',
    },
    success: {
      low: 'border-success/20 shadow-[0_0_15px_rgba(34,197,94,0.1)]',
      medium: 'border-success/30 shadow-[0_0_20px_rgba(34,197,94,0.15),0_0_40px_rgba(34,197,94,0.05)]',
      high: 'border-success/40 shadow-[0_0_30px_rgba(34,197,94,0.25),0_0_60px_rgba(34,197,94,0.1)]',
    },
    danger: {
      low: 'border-danger/20 shadow-[0_0_15px_rgba(239,68,68,0.1)]',
      medium: 'border-danger/30 shadow-[0_0_20px_rgba(239,68,68,0.15),0_0_40px_rgba(239,68,68,0.05)]',
      high: 'border-danger/40 shadow-[0_0_30px_rgba(239,68,68,0.25),0_0_60px_rgba(239,68,68,0.1)]',
    },
    multi: {
      low: 'border-white/10 shadow-[0_0_15px_rgba(0,212,255,0.1),0_0_15px_rgba(168,85,247,0.1)]',
      medium: 'border-white/15 shadow-[0_0_20px_rgba(0,212,255,0.15),0_0_20px_rgba(168,85,247,0.15)]',
      high: 'border-white/20 shadow-[0_0_30px_rgba(0,212,255,0.2),0_0_30px_rgba(168,85,247,0.2)]',
    },
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={cn(
        'relative rounded-2xl backdrop-blur-xl bg-white/[0.03] border p-5',
        'transition-all duration-300',
        glowClasses[glowColor][intensity],
        animated && 'glow-animated',
        'hover:scale-[1.01]',
        className
      )}
    >
      {children}
    </motion.div>
  )
}

interface StatCardProps {
  label: string
  value: string | number
  subValue?: string
  trend?: 'up' | 'down' | 'neutral'
  icon?: ReactNode
  glowing?: boolean
  className?: string
}

export function StatCard({ 
  label, 
  value, 
  subValue, 
  trend, 
  icon, 
  glowing = false,
  className 
}: StatCardProps) {
  const trendColors = {
    up: 'text-success',
    down: 'text-danger',
    neutral: 'text-text-secondary',
  }

  const trendGlow = {
    up: 'glow-success',
    down: 'glow-danger',
    neutral: '',
  }

  const CardWrapper = glowing ? AnimatedBorderCard : Card

  return (
    <CardWrapper className={cn('', className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="stat-label">{label}</p>
          <p className={cn(
            'stat-value font-mono',
            trend && trendColors[trend],
          )}>
            {value}
          </p>
          {subValue && (
            <p className={cn(
              'text-sm font-medium',
              trend ? trendColors[trend] : 'text-text-secondary'
            )}>
              {subValue}
            </p>
          )}
        </div>
        {icon && (
          <div className={cn(
            'p-2.5 rounded-xl',
            'bg-gradient-to-br from-accent-cyan/10 to-accent-purple/10',
            'border border-white/5',
            trend && trendGlow[trend]
          )}>
            {icon}
          </div>
        )}
      </div>
    </CardWrapper>
  )
}

interface NeonCardProps {
  children: ReactNode
  color?: 'cyan' | 'purple' | 'pink' | 'emerald'
  className?: string
}

export function NeonCard({ children, color = 'cyan', className }: NeonCardProps) {
  const colorStyles = {
    cyan: 'border-accent-cyan/50 hover:border-accent-cyan shadow-[0_0_20px_rgba(0,212,255,0.2)] hover:shadow-[0_0_40px_rgba(0,212,255,0.4)]',
    purple: 'border-accent-purple/50 hover:border-accent-purple shadow-[0_0_20px_rgba(168,85,247,0.2)] hover:shadow-[0_0_40px_rgba(168,85,247,0.4)]',
    pink: 'border-accent-pink/50 hover:border-accent-pink shadow-[0_0_20px_rgba(236,72,153,0.2)] hover:shadow-[0_0_40px_rgba(236,72,153,0.4)]',
    emerald: 'border-accent-emerald/50 hover:border-accent-emerald shadow-[0_0_20px_rgba(16,185,129,0.2)] hover:shadow-[0_0_40px_rgba(16,185,129,0.4)]',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={cn(
        'relative rounded-2xl bg-bg-secondary/80 backdrop-blur-xl border-2 p-5',
        'transition-all duration-500 ease-out',
        colorStyles[color],
        className
      )}
    >
      {children}
    </motion.div>
  )
}
