'use client'

import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, X, Bell } from 'lucide-react'
import { useStore } from '@/stores/store'
import { cn } from '@/lib/utils'
import type { AlertTrigger } from '@/types'

export function AlertNotifications() {
  const { triggeredAlerts, dismissTriggeredAlert } = useStore()

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
      <AnimatePresence mode="popLayout">
        {triggeredAlerts.map((alert, index) => (
          <AlertToast
            key={`${alert.alert_id}-${alert.triggered_at}`}
            alert={alert}
            onDismiss={() => dismissTriggeredAlert(index)}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}

interface AlertToastProps {
  alert: AlertTrigger
  onDismiss: () => void
}

function AlertToast({ alert, onDismiss }: AlertToastProps) {
  // Auto-dismiss after 10 seconds
  useEffect(() => {
    const timer = setTimeout(onDismiss, 10000)
    return () => clearTimeout(timer)
  }, [onDismiss])

  const isZScoreAlert = alert.rule_type.includes('zscore')
  const alertColor = isZScoreAlert
    ? alert.triggered_value > 0
      ? 'border-danger/50 bg-danger/10'
      : 'border-success/50 bg-success/10'
    : 'border-warning/50 bg-warning/10'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 100, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 100, scale: 0.9 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className={cn(
        'relative rounded-xl border backdrop-blur-xl p-4 shadow-lg',
        alertColor
      )}
    >
      {/* Animated border glow */}
      <motion.div
        className="absolute inset-0 rounded-xl"
        animate={{
          boxShadow: [
            '0 0 20px rgba(239, 68, 68, 0.2)',
            '0 0 30px rgba(239, 68, 68, 0.4)',
            '0 0 20px rgba(239, 68, 68, 0.2)',
          ],
        }}
        transition={{ duration: 2, repeat: Infinity }}
      />

      <div className="relative flex items-start gap-3">
        <div className="flex-shrink-0">
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 0.5, repeat: 3 }}
          >
            <Bell className="w-5 h-5 text-warning" />
          </motion.div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">{alert.alert_name}</span>
            <AlertTriangle className="w-4 h-4 text-warning" />
          </div>
          <p className="text-sm text-text-secondary mt-1 line-clamp-2">
            {alert.message}
          </p>
          <div className="flex items-center gap-2 mt-2 text-xs text-text-muted">
            <span>Value: {alert.triggered_value.toFixed(4)}</span>
            <span>•</span>
            <span>Threshold: {alert.threshold}</span>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="flex-shrink-0 p-1 hover:bg-white/10 rounded-lg transition-colors"
        >
          <X className="w-4 h-4 text-text-secondary" />
        </button>
      </div>
    </motion.div>
  )
}

// Sound effect for alerts (optional)
export function playAlertSound() {
  try {
    const audio = new Audio('/alert.mp3')
    audio.volume = 0.5
    audio.play().catch(() => {})
  } catch (e) {
    // Ignore audio errors
  }
}

