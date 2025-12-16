'use client'

import { useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import { Card, CardHeader, GlowCard } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import { RefreshCw, TrendingUp, Activity } from 'lucide-react'
import type { ApexOptions } from 'apexcharts'
import type { TimeSeriesData } from '@/types'

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false })

export function CorrelationChart() {
  const { timeframe, window } = useStore()
  const [data, setData] = useState<TimeSeriesData | null>(null)
  const [loading, setLoading] = useState(false)

  const fetchData = async () => {
    setLoading(true)
    try {
      const result = await api.getTimeSeries(window, timeframe, 200)
      setData(result)
    } catch (e) {
      console.error('Failed to fetch correlation data:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 15000)
    return () => clearInterval(interval)
  }, [timeframe, window])

  const chartData = useMemo(() => {
    if (!data?.correlation) return []

    return [
      {
        name: 'Correlation',
        data: data.correlation.map((p) => ({
          x: new Date(p.timestamp),
          y: p.value,
        })),
      },
    ]
  }, [data])

  const chartOptions: ApexOptions = useMemo(() => ({
    chart: {
      type: 'area',
      height: 250,
      background: 'transparent',
      fontFamily: 'Inter, system-ui, sans-serif',
      toolbar: { 
        show: false,
        offsetX: 0,
        offsetY: 10,
      },
      animations: {
        enabled: true,
        speed: 600,
        dynamicAnimation: {
          enabled: true,
          speed: 400,
        },
      },
      zoom: { enabled: false },
      dropShadow: {
        enabled: true,
        top: 0,
        left: 0,
        blur: 10,
        opacity: 0.4,
        color: '#a855f7',
      },
    },
    theme: { mode: 'dark' },
    colors: ['#a855f7'],
    stroke: {
      width: 3,
      curve: 'smooth',
      lineCap: 'round',
    },
    fill: {
      type: 'gradient',
      gradient: {
        shade: 'dark',
        type: 'vertical',
        shadeIntensity: 0.5,
        gradientToColors: ['#a855f733'],
        inverseColors: false,
        opacityFrom: 0.6,
        opacityTo: 0.05,
        stops: [0, 100],
      },
    },
    grid: {
      show: true,
      borderColor: 'rgba(255, 255, 255, 0.05)',
      strokeDashArray: 0,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
      padding: { left: 10, right: 10, top: 20, bottom: 10 },
    },
    xaxis: {
      type: 'datetime',
      labels: {
        show: true,
        style: { colors: '#64748b', fontSize: '10px', fontWeight: 500 },
        datetimeFormatter: { hour: 'HH:mm', minute: 'HH:mm' },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: {
        show: true,
        stroke: { color: '#a855f7', width: 1, dashArray: 4 },
      },
    },
    yaxis: {
      min: -1,
      max: 1,
      tickAmount: 4,
      labels: {
        style: { colors: '#64748b', fontSize: '11px', fontWeight: 500 },
        formatter: (val) => val.toFixed(1),
        offsetX: -8,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    annotations: {
      yaxis: [
        {
          y: 0,
          borderColor: '#64748b',
          borderWidth: 1,
          strokeDashArray: 6,
          label: {
            text: 'Zero',
            style: { color: '#64748b', fontSize: '10px', background: 'transparent' },
          },
        },
        {
          y: 0.8,
          borderColor: '#22c55e',
          borderWidth: 1,
          strokeDashArray: 4,
        },
        {
          y: -0.8,
          borderColor: '#22c55e',
          borderWidth: 1,
          strokeDashArray: 4,
        },
      ],
    },
    tooltip: {
      enabled: true,
      theme: 'dark',
      x: { format: 'HH:mm:ss' },
      y: {
        formatter: (val) => `ρ = ${val.toFixed(4)}`,
      },
      marker: { show: true },
      style: { fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' },
    },
    markers: {
      size: 0,
      hover: { size: 6, sizeOffset: 3 },
    },
    dataLabels: {
      enabled: false,
    },
  }), [])

  const currentCorr = data?.correlation?.[data.correlation.length - 1]?.value || 0
  const corrStatus = Math.abs(currentCorr) > 0.8 ? 'success' : Math.abs(currentCorr) > 0.5 ? 'info' : 'warning'
  const corrStrength = Math.abs(currentCorr) > 0.8 ? 'Strong' : Math.abs(currentCorr) > 0.5 ? 'Moderate' : 'Weak'

  return (
    <Card variant="animated" className="h-full">
      <CardHeader
        icon={<Activity className="w-4 h-4" />}
        action={
          <div className="flex items-center gap-2">
            <motion.button
              whileHover={{ rotate: 180 }}
              transition={{ duration: 0.3 }}
              onClick={fetchData}
              disabled={loading}
              className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-accent-purple transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </motion.button>
            <Badge variant={corrStatus} size="sm" glow>
              {currentCorr >= 0 ? '+' : ''}{currentCorr.toFixed(3)}
            </Badge>
          </div>
        }
      >
        Rolling Correlation
      </CardHeader>

      {/* Correlation Strength Indicator */}
      <div className="flex items-center gap-4 mb-4 px-1">
        <div className="flex-1">
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(Math.abs(currentCorr) / 1) * 100}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className={`h-full rounded-full ${
                currentCorr >= 0 
                  ? 'bg-gradient-to-r from-accent-purple to-accent-cyan' 
                  : 'bg-gradient-to-r from-accent-pink to-accent-purple'
              }`}
            />
          </div>
        </div>
        <span className={`text-xs font-semibold uppercase tracking-wider ${
          corrStatus === 'success' ? 'text-success' : 
          corrStatus === 'info' ? 'text-accent-cyan' : 'text-warning'
        }`}>
          {corrStrength}
        </span>
      </div>

      <div className="relative pt-4">
        <div className="h-[280px]">
        {loading && !data ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-xl bg-accent-purple/10 flex items-center justify-center">
                <Activity className="w-6 h-6 text-accent-purple animate-pulse" />
              </div>
              <p className="text-text-secondary text-sm">Loading correlation data...</p>
            </div>
          </div>
        ) : chartData.length > 0 && chartData[0].data.length > 0 ? (
          <Chart
            options={chartOptions}
            series={chartData}
            type="area"
            height="100%"
            width="100%"
          />
        ) : (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-xl bg-accent-purple/10 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-accent-purple" />
              </div>
              <div>
                <p className="text-text-secondary text-sm">Collecting correlation data...</p>
                <p className="text-text-secondary/60 text-xs mt-1">Window: {window} periods</p>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Stats footer */}
      {data?.correlation && data.correlation.length > 0 && (
        <div className="mt-6 pt-4 border-t border-white/5 grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-xs text-text-secondary uppercase tracking-wider mb-1">Current</p>
            <p className={`font-mono text-sm font-semibold ${currentCorr >= 0 ? 'text-accent-cyan' : 'text-accent-pink'}`}>
              {currentCorr.toFixed(4)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-text-secondary uppercase tracking-wider mb-1">Mean</p>
            <p className="font-mono text-sm font-semibold text-text-primary">
              {(data.correlation.reduce((a, b) => a + b.value, 0) / data.correlation.length).toFixed(4)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-text-secondary uppercase tracking-wider mb-1">Range</p>
            <p className="font-mono text-sm font-semibold text-text-primary">
              {(Math.max(...data.correlation.map(d => d.value)) - Math.min(...data.correlation.map(d => d.value))).toFixed(4)}
            </p>
          </div>
        </div>
      )}
    </Card>
  )
}
