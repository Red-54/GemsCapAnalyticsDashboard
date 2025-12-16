'use client'

import { useState, useRef, useEffect, ReactNode, InputHTMLAttributes, forwardRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Check, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Option {
  value: string
  label: string
  icon?: ReactNode
  description?: string
}

interface SelectProps {
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label?: string
  icon?: ReactNode
  className?: string
}

export function Select({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  label,
  icon,
  className,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className={cn('relative', className)} ref={containerRef}>
      {label && (
        <label className="block text-sm font-medium text-text-secondary mb-2">{label}</label>
      )}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'w-full flex items-center justify-between gap-2',
          'px-4 py-3 rounded-xl',
          'bg-white/[0.03] border border-white/10',
          'text-sm text-text-primary',
          'hover:bg-white/[0.06] hover:border-white/20',
          'focus:outline-none focus:border-accent-cyan/50',
          'focus:shadow-[0_0_0_3px_rgba(0,212,255,0.1),0_0_20px_rgba(0,212,255,0.1)]',
          'transition-all duration-300',
          isOpen && 'border-accent-cyan/50 shadow-[0_0_20px_rgba(0,212,255,0.15)]'
        )}
      >
        <span className="flex items-center gap-2.5">
          {icon && <span className="text-accent-cyan">{icon}</span>}
          {selectedOption?.icon}
          <span className={selectedOption ? 'text-text-primary' : 'text-text-secondary'}>
            {selectedOption?.label || placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'w-4 h-4 text-text-secondary transition-transform duration-300',
            isOpen && 'rotate-180 text-accent-cyan'
          )}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
            className={cn(
              'absolute z-[100] w-full mt-2',
              'py-2 rounded-xl',
              'bg-bg-secondary border border-white/10',
              'shadow-[0_10px_40px_rgba(0,0,0,0.4),0_0_30px_rgba(0,212,255,0.05)]'
            )}
          >
            {options.map((option, index) => (
              <motion.button
                key={option.value}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-2',
                  'px-4 py-2.5 text-sm',
                  'hover:bg-accent-cyan/10',
                  'transition-all duration-200',
                  option.value === value
                    ? 'text-accent-cyan bg-accent-cyan/5'
                    : 'text-text-primary'
                )}
              >
                <span className="flex items-center gap-2.5">
                  {option.icon}
                  <span>{option.label}</span>
                  {option.description && (
                    <span className="text-text-secondary text-xs">({option.description})</span>
                  )}
                </span>
                {option.value === value && (
                  <Check className="w-4 h-4 text-accent-cyan" />
                )}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface SliderProps {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  label?: string
  showValue?: boolean
  unit?: string
  className?: string
}

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  showValue = true,
  unit = '',
  className,
}: SliderProps) {
  const percentage = ((value - min) / (max - min)) * 100

  return (
    <div className={cn('w-full', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between mb-3">
          {label && (
            <label className="text-sm font-medium text-text-secondary">{label}</label>
          )}
          {showValue && (
            <span className="text-sm font-mono font-semibold text-accent-cyan">
              {value}{unit}
            </span>
          )}
        </div>
      )}
      <div className="relative group h-2 flex items-center">
        {/* Track background */}
        <div className="absolute inset-0 h-2 rounded-full bg-white/5 overflow-hidden">
          {/* Filled track */}
          <motion.div 
            className="h-full bg-gradient-to-r from-accent-cyan to-accent-purple"
            initial={false}
            animate={{ width: `${percentage}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          />
        </div>
        
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className={cn(
            'relative w-full h-2 appearance-none cursor-pointer bg-transparent z-10 m-0 p-0',
            // Track styles
            '[&::-webkit-slider-runnable-track]:w-full [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-runnable-track]:border-none',
            '[&::-moz-range-track]:w-full [&::-moz-range-track]:h-2 [&::-moz-range-track]:bg-transparent [&::-moz-range-track]:border-none',
            
            // Thumb styles - Webkit
            '[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:-mt-[5px]',
            '[&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:h-[18px]',
            '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gradient-to-br [&::-webkit-slider-thumb]:from-accent-cyan [&::-webkit-slider-thumb]:to-accent-purple',
            '[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white/20',
            '[&::-webkit-slider-thumb]:shadow-[0_0_15px_rgba(0,212,255,0.5),0_2px_6px_rgba(0,0,0,0.3)]',
            '[&::-webkit-slider-thumb]:transition-all [&::-webkit-slider-thumb]:duration-200',
            
            // Thumb hover - Webkit
            '[&::-webkit-slider-thumb]:hover:scale-115',
            '[&::-webkit-slider-thumb]:hover:shadow-[0_0_25px_rgba(0,212,255,0.7),0_2px_8px_rgba(0,0,0,0.4)]',
            
            // Thumb focus - Webkit
            '[&::-webkit-slider-thumb]:focus:shadow-[0_0_30px_rgba(0,212,255,0.8),0_0_0_4px_rgba(0,212,255,0.2)]',

            // Thumb styles - Firefox
            '[&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:h-[18px]',
            '[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-gradient-to-br [&::-moz-range-thumb]:from-accent-cyan [&::-moz-range-thumb]:to-accent-purple',
            '[&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white/20',
            '[&::-moz-range-thumb]:shadow-[0_0_15px_rgba(0,212,255,0.5)]',
            '[&::-moz-range-thumb]:translate-y-0'
          )}
        />
      </div>
    </div>
  )
}

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'size'> {
  value: string | number
  onChange: (value: string) => void
  label?: string
  icon?: ReactNode
  error?: string
  success?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const inputSizeClasses = {
  sm: 'px-3 py-2 text-sm',
  md: 'px-4 py-3 text-sm',
  lg: 'px-5 py-4 text-base',
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  value,
  onChange,
  type = 'text',
  placeholder,
  label,
  icon,
  error,
  success,
  size = 'md',
  className,
  ...props
}, ref) => {
  const [isFocused, setIsFocused] = useState(false)
  
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="block text-sm font-medium text-text-secondary mb-2">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <div className={cn(
            'absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-300',
            isFocused ? 'text-accent-cyan' : 'text-text-secondary'
          )}>
            {icon}
          </div>
        )}
        <input
          ref={ref}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder}
          className={cn(
            'input-glow w-full rounded-xl',
            'text-text-primary placeholder-text-secondary/50',
            inputSizeClasses[size],
            icon && 'pl-11',
            error && 'border-danger/50 focus:border-danger focus:shadow-[0_0_0_3px_rgba(239,68,68,0.1)]',
            success && 'border-success/50 focus:border-success focus:shadow-[0_0_0_3px_rgba(34,197,94,0.1)]',
            type === 'number' && 'font-mono'
          )}
          {...props}
        />
        
        {/* Animated glow effect on focus */}
        {isFocused && !error && !success && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 -z-10 rounded-xl bg-accent-cyan/10 blur-xl"
          />
        )}
      </div>
      
      {error && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1.5 text-xs text-danger"
        >
          {error}
        </motion.p>
      )}
    </div>
  )
})

Input.displayName = 'Input'

// Number Input with increment/decrement buttons
interface NumberInputProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  label?: string
  unit?: string
  className?: string
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  unit,
  className,
}: NumberInputProps) {
  const handleIncrement = () => {
    const newValue = Math.min(max, value + step)
    onChange(newValue)
  }

  const handleDecrement = () => {
    const newValue = Math.max(min, value - step)
    onChange(newValue)
  }

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="block text-sm font-medium text-text-secondary mb-2">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleDecrement}
          disabled={value <= min}
          className={cn(
            'p-2.5 rounded-lg',
            'bg-white/5 border border-white/10',
            'text-text-secondary hover:text-text-primary hover:bg-white/10',
            'transition-all duration-200',
            'disabled:opacity-30 disabled:cursor-not-allowed'
          )}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3 7h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </motion.button>
        
        <div className="flex-1 relative">
          <input
            type="number"
            value={value}
            onChange={(e) => {
              const newValue = Number(e.target.value)
              if (newValue >= min && newValue <= max) {
                onChange(newValue)
              }
            }}
            min={min}
            max={max}
            step={step}
            className={cn(
              'input-glow w-full px-4 py-2.5 rounded-xl text-center',
              'font-mono text-lg font-semibold text-text-primary',
              '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
            )}
          />
          {unit && (
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-text-secondary text-sm">
              {unit}
            </span>
          )}
        </div>
        
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleIncrement}
          disabled={value >= max}
          className={cn(
            'p-2.5 rounded-lg',
            'bg-white/5 border border-white/10',
            'text-text-secondary hover:text-text-primary hover:bg-white/10',
            'transition-all duration-200',
            'disabled:opacity-30 disabled:cursor-not-allowed'
          )}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 3v8M3 7h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </motion.button>
      </div>
    </div>
  )
}

// Search Input with animated styling
interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}

export function SearchInput({ value, onChange, placeholder = 'Search...', className }: SearchInputProps) {
  const [isFocused, setIsFocused] = useState(false)
  
  return (
    <div className={cn('relative', className)}>
      <Search className={cn(
        'absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-300',
        isFocused ? 'text-accent-cyan' : 'text-text-secondary'
      )} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={placeholder}
        className={cn(
          'w-full pl-10 pr-4 py-2.5 rounded-xl',
          'bg-white/[0.03] border border-white/10',
          'text-sm text-text-primary placeholder-text-secondary/50',
          'focus:border-accent-cyan/50 focus:bg-accent-cyan/5',
          'focus:shadow-[0_0_0_3px_rgba(0,212,255,0.1),0_0_20px_rgba(0,212,255,0.1)]',
          'transition-all duration-300'
        )}
      />
    </div>
  )
}
