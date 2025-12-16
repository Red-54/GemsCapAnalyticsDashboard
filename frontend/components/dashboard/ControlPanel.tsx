'use client'

import { motion } from 'framer-motion'
import { Clock, BarChart2, Sliders, RefreshCw } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select, Slider } from '@/components/ui/Select'
import { ToggleButton, Button } from '@/components/ui/Button'
import { useStore } from '@/stores/store'
import type { Timeframe, RegressionMethod } from '@/types'

const timeframeOptions = [
  { value: '1s', label: '1 Second' },
  { value: '1m', label: '1 Minute' },
  { value: '5m', label: '5 Minutes' },
]

const methodOptions = [
  { value: 'ols', label: 'OLS' },
  { value: 'kalman', label: 'Kalman' },
  { value: 'huber', label: 'Huber' },
  { value: 'theil_sen', label: 'Theil-Sen' },
]

interface ControlPanelProps {
  onRefresh?: () => void
  loading?: boolean
}

export function ControlPanel({ onRefresh, loading }: ControlPanelProps) {
  const {
    timeframe,
    setTimeframe,
    window: rollingWindow,
    setWindow,
    regressionMethod,
    setRegressionMethod,
  } = useStore()

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-accent-cyan" />
          Settings
        </div>
      </CardHeader>

      <div className="space-y-5">
        {/* Timeframe Selection */}
        <div>
          <label className="flex items-center gap-2 text-sm text-text-secondary mb-2">
            <Clock className="w-4 h-4" />
            Timeframe
          </label>
          <ToggleButton
            options={[
              { value: '1s', label: '1s' },
              { value: '1m', label: '1m' },
              { value: '5m', label: '5m' },
            ]}
            value={timeframe}
            onChange={(v) => setTimeframe(v as Timeframe)}
            className="w-full"
          />
        </div>

        {/* Rolling Window */}
        <div>
          <Slider
            label="Rolling Window"
            value={rollingWindow}
            onChange={setWindow}
            min={20}
            max={500}
            step={10}
          />
        </div>

        {/* Regression Method */}
        <div>
          <label className="flex items-center gap-2 text-sm text-text-secondary mb-2">
            <BarChart2 className="w-4 h-4" />
            Regression Method
          </label>
          <Select
            options={methodOptions}
            value={regressionMethod}
            onChange={(v) => setRegressionMethod(v as RegressionMethod)}
          />
        </div>

        {/* Refresh Button */}
        {onRefresh && (
          <Button
            onClick={onRefresh}
            loading={loading}
            variant="secondary"
            className="w-full"
            icon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh Data
          </Button>
        )}
      </div>
    </Card>
  )
}

export function QuickControls() {
  const { timeframe, setTimeframe } = useStore()

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-2"
    >
      <span className="text-sm text-text-secondary mr-2">Timeframe:</span>
      <ToggleButton
        options={[
          { value: '1s', label: '1s' },
          { value: '1m', label: '1m' },
          { value: '5m', label: '5m' },
        ]}
        value={timeframe}
        onChange={(v) => setTimeframe(v as Timeframe)}
      />
    </motion.div>
  )
}

