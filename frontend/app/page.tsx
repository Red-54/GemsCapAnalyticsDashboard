'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Settings, X } from 'lucide-react'

// Dashboard components
import { Header } from '@/components/dashboard/Header'
import { PriceCard } from '@/components/dashboard/PriceCards'
import { SignalIndicator } from '@/components/dashboard/SignalIndicator'
import { ControlPanel, QuickControls } from '@/components/dashboard/ControlPanel'

// Charts
import { PriceChart } from '@/components/charts/PriceChart'
import { SpreadChart } from '@/components/charts/SpreadChart'
import { ZScoreGauge } from '@/components/charts/ZScoreGauge'
import { CorrelationChart } from '@/components/charts/CorrelationChart'
import { BacktestPanel } from '@/components/charts/BacktestChart'

// Analytics
import { AnalyticsPanel } from '@/components/analytics/AnalyticsPanel'

// Alerts
import { AlertList } from '@/components/alerts/AlertList'
import { AlertNotifications } from '@/components/alerts/AlertNotification'

// Export
import { ExportButton } from '@/components/export/ExportButton'

// Hooks
import { useWebSocket } from '@/hooks/useWebSocket'
import { useAnalyticsData } from '@/hooks/useAnalytics'
import { useStore } from '@/stores/store'

// UI
import { Card } from '@/components/ui/Card'
import { IconButton } from '@/components/ui/Button'

export default function Dashboard() {
  const [showSettings, setShowSettings] = useState(false)
  const [showAlerts, setShowAlerts] = useState(false)
  
  // WebSocket connection
  const { isConnected, connectionStatus } = useWebSocket()
  
  // Data fetching
  const { loading, fetchAnalyticsSummary, fetchOHLC } = useAnalyticsData({
    autoFetch: true,
    fetchInterval: 3000,
  })

  // Initial data load
  useEffect(() => {
    fetchOHLC('btcusdt')
    fetchOHLC('ethusdt')
  }, [fetchOHLC])

  return (
    <div className="min-h-screen">
      {/* Header */}
      <Header
        onSettingsClick={() => setShowSettings(!showSettings)}
        onAlertsClick={() => setShowAlerts(!showAlerts)}
      />

      {/* Alert Notifications */}
      <AlertNotifications />

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        {/* Top Row - Price Cards + Signal + Quick Controls */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6"
        >
          <PriceCard symbol="btcusdt" label="BTC/USDT" decimals={2} />
          <PriceCard symbol="ethusdt" label="ETH/USDT" decimals={2} />
          <SignalIndicator />
        </motion.div>

        {/* Quick Controls */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex items-center justify-between mb-6"
        >
          <QuickControls />
          <ExportButton />
        </motion.div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Charts */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <PriceChart />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <SpreadChart />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <CorrelationChart />
            </motion.div>
          </div>

          {/* Right Column - Analytics & Controls */}
          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <ZScoreGauge />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
            >
              <AnalyticsPanel />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
            >
              <BacktestPanel />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 }}
            >
              <AlertList />
            </motion.div>
          </div>
        </div>
      </main>

      {/* Settings Sidebar */}
      <SettingsSidebar
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onRefresh={fetchAnalyticsSummary}
        loading={loading}
      />
    </div>
  )
}

interface SettingsSidebarProps {
  isOpen: boolean
  onClose: () => void
  onRefresh: () => void
  loading: boolean
}

function SettingsSidebar({ isOpen, onClose, onRefresh, loading }: SettingsSidebarProps) {
  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: isOpen ? 0 : '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed top-0 right-0 bottom-0 w-80 bg-bg-secondary/95 backdrop-blur-xl border-l border-white/10 z-50 shadow-2xl"
      >
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-accent-cyan" />
            <span className="font-semibold">Settings</span>
          </div>
          <IconButton
            icon={<X className="w-5 h-5" />}
            onClick={onClose}
            variant="ghost"
          />
        </div>

        <div className="p-4">
          <ControlPanel onRefresh={onRefresh} loading={loading} />
        </div>
      </motion.div>
    </>
  )
}

