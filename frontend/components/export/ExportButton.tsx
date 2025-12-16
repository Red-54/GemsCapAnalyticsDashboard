'use client'

import { useState } from 'react'
import { Download, FileSpreadsheet, BarChart2, History, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Card, CardHeader } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import type { Timeframe } from '@/types'

type ExportType = 'ohlc' | 'analytics' | 'backtest'

const exportTypes = [
  { value: 'ohlc', label: 'OHLC Data', icon: FileSpreadsheet },
  { value: 'analytics', label: 'Analytics Data', icon: BarChart2 },
  { value: 'backtest', label: 'Backtest Trades', icon: History },
]

export function ExportButton() {
  const [showModal, setShowModal] = useState(false)
  const [exportType, setExportType] = useState<ExportType>('ohlc')
  const [symbol, setSymbol] = useState('btcusdt')
  const { timeframe } = useStore()
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      const blob = await api.exportCSV(
        exportType,
        exportType === 'ohlc' ? symbol : undefined,
        timeframe
      )
      
      // Create download link
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${exportType}_${symbol}_${timeframe}_${Date.now()}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
      setShowModal(false)
    } catch (e) {
      console.error('Export failed:', e)
      alert('Export failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        onClick={() => setShowModal(true)}
        variant="secondary"
        size="sm"
        icon={<Download className="w-4 h-4" />}
      >
        Export
      </Button>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Export Data"
        size="sm"
      >
        <div className="space-y-4">
          <Select
            label="Export Type"
            options={exportTypes.map(t => ({ value: t.value, label: t.label }))}
            value={exportType}
            onChange={(v) => setExportType(v as ExportType)}
          />

          {exportType === 'ohlc' && (
            <Select
              label="Symbol"
              options={[
                { value: 'btcusdt', label: 'BTC/USDT' },
                { value: 'ethusdt', label: 'ETH/USDT' },
              ]}
              value={symbol}
              onChange={setSymbol}
            />
          )}

          <div className="text-sm text-text-secondary">
            Timeframe: <span className="font-mono text-text-primary">{timeframe}</span>
          </div>

          <Button
            onClick={handleExport}
            loading={loading}
            className="w-full"
            icon={<Download className="w-4 h-4" />}
          >
            Download CSV
          </Button>
        </div>
      </Modal>
    </>
  )
}

export function ExportPanel() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Download className="w-4 h-4 text-accent-cyan" />
          Data Export
        </div>
      </CardHeader>

      <div className="space-y-3">
        <p className="text-sm text-text-secondary">
          Download historical data and analytics results as CSV files.
        </p>
        
        <div className="flex flex-wrap gap-2">
          <QuickExportButton type="ohlc" symbol="btcusdt" label="BTC OHLC" />
          <QuickExportButton type="ohlc" symbol="ethusdt" label="ETH OHLC" />
          <QuickExportButton type="analytics" label="Analytics" />
        </div>
      </div>
    </Card>
  )
}

interface QuickExportButtonProps {
  type: ExportType
  symbol?: string
  label: string
}

function QuickExportButton({ type, symbol, label }: QuickExportButtonProps) {
  const { timeframe } = useStore()
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      const blob = await api.exportCSV(type, symbol, timeframe)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${type}${symbol ? `_${symbol}` : ''}_${timeframe}_${Date.now()}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (e) {
      console.error('Export failed:', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className="px-3 py-1.5 text-sm rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors disabled:opacity-50 flex items-center gap-2"
    >
      {loading ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Download className="w-3 h-3" />
      )}
      {label}
    </button>
  )
}

