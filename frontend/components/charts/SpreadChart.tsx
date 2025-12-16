'use client'

import { useState, useMemo, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import type { ApexOptions } from 'apexcharts'
import type { TimeSeriesData } from '@/types'

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false })

export function SpreadChart() {
  const { timeframe, window } = useStore()
  const [data, setData] = useState<TimeSeriesData | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const result = await api.getTimeSeries(window, timeframe, 300)
        setData(result)
      } catch (e) {
        console.error('Failed to fetch time series:', e)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    const interval = setInterval(fetchData, 10000) // Refresh every 10s
    return () => clearInterval(interval)
  }, [timeframe, window])

  const chartData = useMemo(() => {
    if (!data) return []

    return [
      {
        name: 'Spread',
        type: 'area',
        data: data.spread.map((p) => ({
          x: new Date(p.timestamp),
          y: p.value,
        })),
      },
      {
        name: 'Z-Score',
        type: 'line',
        data: data.zscore.map((p) => ({
          x: new Date(p.timestamp),
          y: p.value,
        })),
      },
    ]
  }, [data])

  const chartOptions: ApexOptions = useMemo(() => ({
    chart: {
      type: 'line',
      height: 300,
      background: 'transparent',
      toolbar: {
        show: true,
        offsetX: 0,
        offsetY: 10,
        tools: {
          download: true,
          zoom: true,
          zoomin: true,
          zoomout: true,
          pan: true,
          reset: true,
        },
      },
      animations: {
        enabled: true,
        speed: 500,
      },
      zoom: {
        enabled: true,
      },
    },
    theme: {
      mode: 'dark',
    },
    colors: ['#10b981', '#00d4ff'],
    stroke: {
      width: [2, 2],
      curve: 'smooth',
    },
    fill: {
      type: ['gradient', 'solid'],
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.6,
        opacityTo: 0.2,
        stops: [0, 100],
      },
    },
    grid: {
      borderColor: 'rgba(255, 255, 255, 0.1)',
      strokeDashArray: 4,
      padding: {
        top: 20,
        right: 10,
        bottom: 0,
        left: 10,
      },
    },
    xaxis: {
      type: 'datetime',
      labels: {
        style: {
          colors: '#94a3b8',
          fontSize: '11px',
        },
      },
      axisBorder: { color: 'rgba(255, 255, 255, 0.1)' },
      axisTicks: { color: 'rgba(255, 255, 255, 0.1)' },
    },
    yaxis: [
      {
        title: {
          text: 'Spread',
          style: { color: '#10b981' },
        },
        labels: {
          style: { colors: '#10b981' },
          formatter: (val) => val.toFixed(2),
        },
      },
      {
        opposite: true,
        title: {
          text: 'Z-Score',
          style: { color: '#00d4ff' },
        },
        min: -4,
        max: 4,
        labels: {
          style: { colors: '#00d4ff' },
          formatter: (val) => val.toFixed(2),
        },
      },
    ],
    annotations: {
      yaxis: [
        {
          y: 2,
          y2: 4,
          yAxisIndex: 1,
          fillColor: 'rgba(239, 68, 68, 0.1)',
          borderColor: '#ef4444',
          label: {
            text: 'Short Zone',
            style: { color: '#ef4444', background: 'transparent' },
          },
        },
        {
          y: -2,
          y2: -4,
          yAxisIndex: 1,
          fillColor: 'rgba(34, 197, 94, 0.1)',
          borderColor: '#22c55e',
          label: {
            text: 'Long Zone',
            style: { color: '#22c55e', background: 'transparent' },
          },
        },
        {
          y: 0,
          yAxisIndex: 1,
          borderColor: '#64748b',
          strokeDashArray: 4,
          label: {
            text: 'Mean',
            style: { color: '#64748b', background: 'transparent' },
          },
        },
      ],
    },
    tooltip: {
      theme: 'dark',
      shared: true,
      intersect: false,
      x: { format: 'HH:mm:ss' },
    },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      labels: { colors: '#94a3b8' },
    },
  }), [])

  const currentZScore = data?.zscore?.[data.zscore.length - 1]?.value || 0
  const zScoreStatus = Math.abs(currentZScore) > 2 ? 'danger' : Math.abs(currentZScore) > 1.5 ? 'warning' : 'success'

  return (
    <Card className="h-full">
      <CardHeader
        action={
          <Badge variant={zScoreStatus} size="sm">
            Z: {currentZScore.toFixed(2)}
          </Badge>
        }
      >
        SPREAD & Z-SCORE
      </CardHeader>

      <div className="relative pt-4">
        <div className="h-[300px]">
          {loading && !data ? (
            <div className="h-full flex items-center justify-center text-text-secondary">
              Loading chart data...
            </div>
          ) : chartData.length > 0 && chartData[0].data.length > 0 ? (
            <Chart
              options={chartOptions}
              series={chartData}
              type="line"
              height="100%"
              width="100%"
            />
          ) : (
            <div className="h-full flex items-center justify-center text-text-secondary">
              Collecting data for spread analysis...
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

