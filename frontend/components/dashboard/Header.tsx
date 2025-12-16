'use client'

import { motion } from 'framer-motion'
import { Activity, Settings, Bell, Wifi, WifiOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
import { useStore } from '@/stores/store'

interface HeaderProps {
  onSettingsClick?: () => void
  onAlertsClick?: () => void
}

export function Header({ onSettingsClick, onAlertsClick }: HeaderProps) {
  const { isConnected, triggeredAlerts } = useStore()
  const hasNewAlerts = triggeredAlerts.length > 0

  return (
    <motion.header
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="sticky top-0 z-40 w-full"
    >
      <div className="glass border-b border-white/10 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Logo and Title */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-primary rounded-xl blur-lg opacity-50" />
                <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-primary">
                  <Activity className="w-5 h-5 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-xl font-bold gradient-text">
                  GEMSCAP QUANT
                </h1>
                <p className="text-xs text-text-secondary tracking-wider">
                  REAL-TIME ANALYTICS
                </p>
              </div>
            </div>

            {/* Status and Actions */}
            <div className="flex items-center gap-4">
              {/* Connection Status */}
              <div className="flex items-center gap-2">
                {isConnected ? (
                  <Wifi className="w-4 h-4 text-success" />
                ) : (
                  <WifiOff className="w-4 h-4 text-danger" />
                )}
                <StatusBadge status={isConnected ? 'connected' : 'disconnected'} />
              </div>

              {/* Divider */}
              <div className="h-6 w-px bg-white/10" />

              {/* Alert Button */}
              <div className="relative">
                <IconButton
                  icon={<Bell className="w-5 h-5" />}
                  onClick={onAlertsClick}
                  variant="ghost"
                  tooltip="Alerts"
                />
                {hasNewAlerts && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[10px] font-bold"
                  >
                    {triggeredAlerts.length}
                  </motion.span>
                )}
              </div>

              {/* Settings Button */}
              <IconButton
                icon={<Settings className="w-5 h-5" />}
                onClick={onSettingsClick}
                variant="ghost"
                tooltip="Settings"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.header>
  )
}

export function LiveIndicator() {
  return (
    <div className="flex items-center gap-2">
      <span className="relative flex h-3 w-3">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-success" />
      </span>
      <span className="text-sm font-medium text-success">LIVE</span>
    </div>
  )
}

