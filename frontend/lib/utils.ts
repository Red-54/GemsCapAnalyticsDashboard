import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(price: number, decimals: number = 2): string {
  if (price >= 1000) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }
  return price.toFixed(decimals)
}

export function formatCurrency(value: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatPercent(value: number, decimals: number = 2): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

export function formatNumber(value: number, decimals: number = 4): string {
  if (Math.abs(value) >= 1000000) {
    return `${(value / 1000000).toFixed(2)}M`
  }
  if (Math.abs(value) >= 1000) {
    return `${(value / 1000).toFixed(2)}K`
  }
  return value.toFixed(decimals)
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function getSignalColor(signal: string): string {
  switch (signal.toLowerCase()) {
    case 'long':
      return 'text-success'
    case 'short':
      return 'text-danger'
    default:
      return 'text-text-secondary'
  }
}

export function getZScoreColor(zscore: number): string {
  const abs = Math.abs(zscore)
  if (abs > 2) return 'text-danger'
  if (abs > 1.5) return 'text-warning'
  if (abs > 1) return 'text-accent-cyan'
  return 'text-success'
}

export function getZScoreGlowClass(zscore: number): string {
  const abs = Math.abs(zscore)
  if (abs > 2) return 'glow-danger'
  if (abs > 1.5) return 'glow-purple'
  return ''
}

export function getPriceChangeColor(change: number): string {
  if (change > 0) return 'text-success'
  if (change < 0) return 'text-danger'
  return 'text-text-secondary'
}

export function getConnectionStatusColor(isConnected: boolean): string {
  return isConnected ? 'bg-success' : 'bg-danger'
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

// Generate random ID for keys
export function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

// Check if value is within threshold
export function isWithinThreshold(value: number, target: number, threshold: number): boolean {
  return Math.abs(value - target) <= threshold
}

