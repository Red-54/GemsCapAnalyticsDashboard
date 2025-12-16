'use client'

import { useEffect, useState, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { Card, CardHeader } from '@/components/ui/Card'
import { SegmentControl } from '@/components/ui/Button'
import { useStore } from '@/stores/store'
import { formatPrice } from '@/lib/utils'
import { TrendingUp } from 'lucide-react'
import type { ApexOptions } from 'apexcharts'

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false })

type ChartType = 'candlestick' | 'line'

interface PriceDataPoint {
  x: Date
  y: number
}

export function PriceChart() {
  const [chartType, setChartType] = useState<ChartType>('line')
  const { btcCandles, ethCandles, prices } = useStore()
  const [priceHistory, setPriceHistory] = useState<{
    btc: PriceDataPoint[]
    eth: PriceDataPoint[]
  }>({ btc: [], eth: [] })

  // Build price history from live prices when no candles available
  useEffect(() => {
    if (prices.btcusdt?.price || prices.ethusdt?.price) {
      const now = new Date()
      setPriceHistory(prev => ({
        btc: prices.btcusdt?.price 
          ? [...prev.btc.slice(-99), { x: now, y: prices.btcusdt.price }]
          : prev.btc,
        eth: prices.ethusdt?.price
          ? [...prev.eth.slice(-99), { x: now, y: prices.ethusdt.price }]
          : prev.eth,
      }))
    }
  }, [prices.btcusdt?.price, prices.ethusdt?.price])

  // Prepare chart data
  const chartData = useMemo(() => {
    // Use candles if available, otherwise use live price history
    const btcData = btcCandles.length > 0 
      ? btcCandles.slice(-100).map(c => ({ x: new Date(c.timestamp), y: c.close }))
      : priceHistory.btc
    
    const ethData = ethCandles.length > 0 
      ? ethCandles.slice(-100).map(c => ({ x: new Date(c.timestamp), y: c.close }))
      : priceHistory.eth

    if (chartType === 'candlestick' && btcCandles.length > 0) {
      return [
        {
          name: 'BTC/USDT',
          type: 'candlestick',
          data: btcCandles.slice(-100).map((c) => ({
            x: new Date(c.timestamp),
            y: [c.open, c.high, c.low, c.close],
          })),
        },
      ]
    }

    // Line chart with both assets
    return [
      {
        name: 'BTC/USDT',
        type: 'line',
        data: btcData,
      },
      {
        name: 'ETH/USDT',
        type: 'line',
        data: ethData,
      },
    ]
  }, [btcCandles, ethCandles, chartType, priceHistory])

  const chartOptions: ApexOptions = useMemo(() => ({
    chart: {
      type: chartType,
      height: 380,
      background: 'transparent',
      fontFamily: 'Inter, system-ui, sans-serif',
      toolbar: {
        show: true,
        offsetX: 0,
        offsetY: 10,
        tools: {
          download: false,
          selection: true,
          zoom: true,
          zoomin: true,
          zoomout: true,
          pan: true,
          reset: true,
        },
        autoSelected: 'zoom',
      },
      animations: {
        enabled: true,
        speed: 400,
        dynamicAnimation: {
          enabled: true,
          speed: 200,
        },
      },
      zoom: {
        enabled: true,
        type: 'x',
      },
      dropShadow: {
        enabled: true,
        top: 0,
        left: 0,
        blur: 8,
        opacity: 0.3,
        color: '#00d4ff',
      },
    },
    theme: {
      mode: 'dark',
    },
    colors: ['#00d4ff', '#a855f7'],
    stroke: {
      width: chartType === 'line' ? [3, 3] : 1,
      curve: 'smooth',
      lineCap: 'round',
    },
    fill: {
      type: chartType === 'line' ? 'gradient' : 'solid',
      gradient: {
        shade: 'dark',
        type: 'vertical',
        shadeIntensity: 0.5,
        gradientToColors: ['#00d4ff33', '#a855f733'],
        inverseColors: false,
        opacityFrom: 0.5,
        opacityTo: 0.05,
        stops: [0, 100],
      },
    },
    grid: {
      show: true,
      borderColor: 'rgba(255, 255, 255, 0.06)',
      strokeDashArray: 0,
      xaxis: {
        lines: {
          show: false,
        },
      },
      yaxis: {
        lines: {
          show: true,
        },
      },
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
        show: true,
        style: {
          colors: '#64748b',
          fontSize: '11px',
          fontWeight: 500,
        },
        datetimeFormatter: {
          hour: 'HH:mm',
          minute: 'HH:mm:ss',
        },
      },
      axisBorder: {
        show: false,
      },
      axisTicks: {
        show: false,
      },
      crosshairs: {
        show: true,
        stroke: {
          color: '#00d4ff',
          width: 1,
          dashArray: 4,
        },
      },
    },
    yaxis: chartType === 'line' ? [
      {
        title: {
          text: 'BTC',
          style: { 
            color: '#00d4ff',
            fontSize: '12px',
            fontWeight: 600,
          },
        },
        labels: {
          style: { 
            colors: '#00d4ff',
            fontSize: '11px',
            fontWeight: 500,
          },
          formatter: (val: number) => val ? `$${formatPrice(val, 0)}` : '',
        },
        axisBorder: {
          show: false,
        },
        axisTicks: {
          show: false,
        },
      },
      {
        opposite: true,
        title: {
          text: 'ETH',
          style: { 
            color: '#a855f7',
            fontSize: '12px',
            fontWeight: 600,
          },
        },
        labels: {
          style: { 
            colors: '#a855f7',
            fontSize: '11px',
            fontWeight: 500,
          },
          formatter: (val: number) => val ? `$${formatPrice(val, 0)}` : '',
        },
        axisBorder: {
          show: false,
        },
        axisTicks: {
          show: false,
        },
      },
    ] : {
      labels: {
        style: { 
          colors: '#64748b',
          fontSize: '11px',
          fontWeight: 500,
        },
        formatter: (val: number) => val ? `$${formatPrice(val, 0)}` : '',
      },
      axisBorder: {
        show: false,
      },
      axisTicks: {
        show: false,
      },
    },
    tooltip: {
      enabled: true,
      theme: 'dark',
      shared: true,
      intersect: false,
      x: {
        format: 'HH:mm:ss',
      },
      y: {
        formatter: (val: number) => val ? `$${formatPrice(val, 2)}` : 'N/A',
      },
      style: {
        fontSize: '12px',
        fontFamily: 'JetBrains Mono, monospace',
      },
      marker: {
        show: true,
      },
    },
    legend: {
      show: chartType === 'line',
      position: 'top',
      horizontalAlign: 'right',
      offsetY: -5,
      labels: {
        colors: '#94a3b8',
      },
      markers: {
        size: 4,
        strokeWidth: 0,
      },
      itemMargin: {
        horizontal: 12,
      },
    },
    plotOptions: {
      candlestick: {
        colors: {
          upward: '#22c55e',
          downward: '#ef4444',
        },
        wick: {
          useFillColor: true,
        },
      },
    },
    markers: {
      size: 0,
      strokeWidth: 0,
      hover: {
        size: 6,
        sizeOffset: 3,
      },
    },
  }), [chartType])

  // Separate options for BTC Candle Chart
  const btcCandleOptions: ApexOptions = useMemo(() => ({
    ...chartOptions,
    chart: { ...chartOptions.chart, type: 'candlestick', group: 'candles' },
    colors: ['#00d4ff'],
    yaxis: {
      title: { text: 'BTC', style: { color: '#00d4ff', fontSize: '12px', fontWeight: 600 } },
      labels: { style: { colors: '#00d4ff', fontSize: '11px', fontWeight: 500 }, formatter: (val: number) => val ? `$${formatPrice(val, 0)}` : '' },
    },
  }), [chartOptions])

  // Separate options for ETH Candle Chart
  const ethCandleOptions: ApexOptions = useMemo(() => ({
    ...chartOptions,
    chart: { ...chartOptions.chart, type: 'candlestick', group: 'candles' },
    colors: ['#a855f7'],
    yaxis: {
      title: { text: 'ETH', style: { color: '#a855f7', fontSize: '12px', fontWeight: 600 } },
      labels: { style: { colors: '#a855f7', fontSize: '11px', fontWeight: 500 }, formatter: (val: number) => val ? `$${formatPrice(val, 0)}` : '' },
    },
  }), [chartOptions])

  const hasData = chartData.some(series => series.data.length > 0)
  const hasLivePrices = prices.btcusdt?.price || prices.ethusdt?.price

  return (
    <Card variant="animated" className="h-full overflow-hidden">
      <CardHeader
        icon={<TrendingUp className="w-4 h-4" />}
        action={
          <SegmentControl
            options={[
              { value: 'line', label: 'Line' },
              { value: 'candlestick', label: 'Candles' },
            ]}
            value={chartType}
            onChange={(v) => setChartType(v as ChartType)}
          />
        }
      >
        PRICE CHART
      </CardHeader>

      <div className="relative pt-4">
        <div className="h-[380px]">
          {hasData || hasLivePrices ? (
            <>
              {chartType === 'candlestick' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
                  {/* BTC Chart */}
                  <div className="relative h-full min-h-[300px]">
                    <Chart
                      options={btcCandleOptions}
                      series={[{
                        name: 'BTC/USDT',
                        data: btcCandles.slice(-100).map(c => ({
                          x: new Date(c.timestamp),
                          y: [c.open, c.high, c.low, c.close]
                        }))
                      }]}
                      type="candlestick"
                      height="100%"
                      width="100%"
                    />
                  </div>
                  {/* ETH Chart */}
                  <div className="relative h-full min-h-[300px]">
                    <Chart
                      options={ethCandleOptions}
                      series={[{
                        name: 'ETH/USDT',
                        data: ethCandles.slice(-100).map(c => ({
                          x: new Date(c.timestamp),
                          y: [c.open, c.high, c.low, c.close]
                        }))
                      }]}
                      type="candlestick"
                      height="100%"
                      width="100%"
                    />
                  </div>
                </div>
              ) : (
                <Chart
                  options={chartOptions}
                  series={chartData}
                  type="line"
                  height="100%"
                  width="100%"
                />
              )}

              {/* Live price overlay */}
              {!hasData && hasLivePrices && (
                <div className="absolute top-4 left-4 space-y-2 pointer-events-none">
                  {prices.btcusdt?.price && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent-cyan/10 border border-accent-cyan/20">
                      <span className="w-2 h-2 rounded-full bg-accent-cyan animate-pulse" />
                      <span className="text-accent-cyan font-mono text-sm font-medium">
                        BTC: ${formatPrice(prices.btcusdt.price, 2)}
                      </span>
                    </div>
                  )}
                  {prices.ethusdt?.price && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent-purple/10 border border-accent-purple/20">
                      <span className="w-2 h-2 rounded-full bg-accent-purple animate-pulse" />
                      <span className="text-accent-purple font-mono text-sm font-medium">
                        ETH: ${formatPrice(prices.ethusdt.price, 2)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center">
                  <TrendingUp className="w-8 h-8 text-accent-cyan animate-pulse" />
                </div>
                <div>
                  <p className="text-text-secondary font-medium">Waiting for price data...</p>
                  <p className="text-sm text-text-secondary/60 mt-1">
                    Connect to backend to see live prices
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
