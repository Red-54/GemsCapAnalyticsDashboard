'use client'

import { ButtonHTMLAttributes, ReactNode } from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gradient' | 'neon' | 'glow'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
  iconPosition?: 'left' | 'right'
}

const variantClasses = {
  primary: cn(
    'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/30',
    'hover:bg-accent-cyan/30 hover:border-accent-cyan/50 hover:shadow-[0_0_20px_rgba(0,212,255,0.2)]',
    'active:bg-accent-cyan/40'
  ),
  secondary: cn(
    'bg-white/5 text-text-primary border border-white/10',
    'hover:bg-white/10 hover:border-white/20',
    'active:bg-white/15'
  ),
  ghost: cn(
    'bg-transparent text-text-secondary border border-transparent',
    'hover:bg-white/5 hover:text-text-primary',
    'active:bg-white/10'
  ),
  danger: cn(
    'bg-danger/20 text-danger border border-danger/30',
    'hover:bg-danger/30 hover:border-danger/50 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)]',
    'active:bg-danger/40'
  ),
  gradient: cn(
    'relative overflow-hidden',
    'bg-gradient-to-r from-accent-cyan to-accent-purple text-white border border-transparent',
    'hover:shadow-[0_0_30px_rgba(0,212,255,0.3),0_0_30px_rgba(168,85,247,0.3)]',
    'active:opacity-90'
  ),
  neon: cn(
    'relative bg-transparent text-accent-cyan border-2 border-accent-cyan',
    'hover:bg-accent-cyan/10 hover:shadow-[0_0_15px_rgba(0,212,255,0.5),0_0_30px_rgba(0,212,255,0.3),inset_0_0_15px_rgba(0,212,255,0.1)]',
    'hover:text-white active:bg-accent-cyan/20'
  ),
  glow: cn(
    'relative overflow-hidden',
    'bg-bg-secondary text-white border border-accent-cyan/50',
    'shadow-[0_0_15px_rgba(0,212,255,0.2)]',
    'hover:border-accent-cyan hover:shadow-[0_0_25px_rgba(0,212,255,0.4),0_0_50px_rgba(0,212,255,0.2)]',
    'active:shadow-[0_0_35px_rgba(0,212,255,0.5)]'
  ),
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
  lg: 'px-6 py-3 text-base gap-2.5 rounded-xl',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconPosition = 'left',
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: disabled || loading ? 1 : 1.02, y: disabled || loading ? 0 : -1 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={cn(
        'inline-flex items-center justify-center font-semibold',
        'transition-all duration-300 ease-out',
        'focus:outline-none focus:ring-2 focus:ring-accent-cyan/50 focus:ring-offset-2 focus:ring-offset-bg-primary',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {/* Shimmer effect for gradient button */}
      {variant === 'gradient' && (
        <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full hover:animate-[shimmer_1.5s_ease_forwards] pointer-events-none" />
      )}
      
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {!loading && icon && iconPosition === 'left' && (
        <span className="flex-shrink-0">{icon}</span>
      )}
      <span className="relative z-10">{children}</span>
      {!loading && icon && iconPosition === 'right' && (
        <span className="flex-shrink-0">{icon}</span>
      )}
    </motion.button>
  )
}

interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  icon: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'neon' | 'glow'
  size?: 'sm' | 'md' | 'lg'
  tooltip?: string
}

const iconSizeClasses = {
  sm: 'p-1.5 rounded-lg',
  md: 'p-2.5 rounded-xl',
  lg: 'p-3 rounded-xl',
}

export function IconButton({
  icon,
  variant = 'ghost',
  size = 'md',
  tooltip,
  className,
  ...props
}: IconButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.08, rotate: variant === 'neon' ? 5 : 0 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={cn(
        'inline-flex items-center justify-center',
        'transition-all duration-300',
        'focus:outline-none focus:ring-2 focus:ring-accent-cyan/50',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        iconSizeClasses[size],
        className
      )}
      title={tooltip}
      {...props}
    >
      {icon}
    </motion.button>
  )
}

interface ButtonGroupProps {
  children: ReactNode
  className?: string
}

export function ButtonGroup({ children, className }: ButtonGroupProps) {
  return (
    <div className={cn(
      'inline-flex rounded-xl overflow-hidden',
      'border border-white/10 bg-white/5',
      'shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
      className
    )}>
      {children}
    </div>
  )
}

interface ToggleButtonProps {
  options: { value: string; label: string; icon?: ReactNode }[]
  value: string
  onChange: (value: string) => void
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const toggleSizeClasses = {
  sm: 'px-2.5 py-1 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
}

export function ToggleButton({ 
  options, 
  value, 
  onChange, 
  size = 'md',
  className 
}: ToggleButtonProps) {
  return (
    <div
      className={cn(
        'toggle-futuristic',
        className
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            toggleSizeClasses[size],
            'font-medium transition-all duration-300',
            value === option.value && 'active'
          )}
        >
          <span className="flex items-center gap-1.5">
            {option.icon}
            {option.label}
          </span>
        </button>
      ))}
    </div>
  )
}

// Futuristic Segment Control
interface SegmentControlProps {
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
  className?: string
}

export function SegmentControl({ options, value, onChange, className }: SegmentControlProps) {
  const activeIndex = options.findIndex(opt => opt.value === value)
  
  return (
    <div
      className={cn(
        'relative inline-flex p-1 rounded-xl',
        'bg-bg-secondary/80 border border-white/10',
        'shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)]',
        className
      )}
    >
      {/* Sliding indicator */}
      <motion.div
        className="absolute top-1 bottom-1 rounded-lg bg-gradient-to-r from-accent-cyan to-accent-purple shadow-[0_0_15px_rgba(0,212,255,0.3)]"
        initial={false}
        animate={{
          x: activeIndex * 100 + '%',
          width: `calc(${100 / options.length}% - 4px)`,
        }}
        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
        style={{
          left: 2,
          width: `calc(${100 / options.length}% - 4px)`,
        }}
      />
      
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-10 px-4 py-2 text-sm font-semibold rounded-lg',
            'transition-colors duration-200',
            'flex-1',
            value === option.value
              ? 'text-white'
              : 'text-text-secondary hover:text-text-primary'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

// Neon Pill Button
interface NeonPillProps {
  children: ReactNode
  color?: 'cyan' | 'purple' | 'pink' | 'green'
  active?: boolean
  onClick?: () => void
  className?: string
}

const neonColorClasses = {
  cyan: {
    base: 'border-accent-cyan/50 text-accent-cyan',
    active: 'bg-accent-cyan/20 border-accent-cyan shadow-[0_0_20px_rgba(0,212,255,0.3)]',
    hover: 'hover:border-accent-cyan hover:shadow-[0_0_15px_rgba(0,212,255,0.2)]',
  },
  purple: {
    base: 'border-accent-purple/50 text-accent-purple',
    active: 'bg-accent-purple/20 border-accent-purple shadow-[0_0_20px_rgba(168,85,247,0.3)]',
    hover: 'hover:border-accent-purple hover:shadow-[0_0_15px_rgba(168,85,247,0.2)]',
  },
  pink: {
    base: 'border-accent-pink/50 text-accent-pink',
    active: 'bg-accent-pink/20 border-accent-pink shadow-[0_0_20px_rgba(236,72,153,0.3)]',
    hover: 'hover:border-accent-pink hover:shadow-[0_0_15px_rgba(236,72,153,0.2)]',
  },
  green: {
    base: 'border-success/50 text-success',
    active: 'bg-success/20 border-success shadow-[0_0_20px_rgba(34,197,94,0.3)]',
    hover: 'hover:border-success hover:shadow-[0_0_15px_rgba(34,197,94,0.2)]',
  },
}

export function NeonPill({ 
  children, 
  color = 'cyan', 
  active = false, 
  onClick,
  className 
}: NeonPillProps) {
  const colors = neonColorClasses[color]
  
  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={cn(
        'px-4 py-1.5 rounded-full border-2 font-semibold text-sm',
        'transition-all duration-300',
        colors.base,
        active ? colors.active : colors.hover,
        className
      )}
    >
      {children}
    </motion.button>
  )
}
