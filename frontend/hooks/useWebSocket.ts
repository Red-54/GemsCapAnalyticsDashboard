'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import { useStore } from '@/stores/store'
import type { WebSocketMessage, AlertTrigger } from '@/types'

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws/live'

interface UseWebSocketOptions {
  autoConnect?: boolean
  reconnectAttempts?: number
  reconnectInterval?: number
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    autoConnect = true,
    reconnectAttempts = 10,
    reconnectInterval = 3000,
  } = options

  const wsRef = useRef<WebSocket | null>(null)
  const reconnectCountRef = useRef(0)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected')

  const {
    setConnected,
    setPrices,
    updateAnalytics,
    addTriggeredAlert,
  } = useStore()

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return
    }

    setConnectionStatus('connecting')
    
    try {
      const ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('WebSocket connected')
        setConnectionStatus('connected')
        setConnected(true)
        reconnectCountRef.current = 0

        // Subscribe to all channels
        ws.send(JSON.stringify({
          action: 'subscribe',
          channels: ['analytics', 'prices', 'alerts', 'ohlc'],
        }))
      }

      ws.onmessage = (event) => {
        try {
          const data: WebSocketMessage = JSON.parse(event.data)
          handleMessage(data)
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e)
        }
      }

      ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason)
        setConnectionStatus('disconnected')
        setConnected(false)
        wsRef.current = null

        // Attempt reconnection
        if (reconnectCountRef.current < reconnectAttempts) {
          reconnectCountRef.current++
          console.log(`Reconnecting... (${reconnectCountRef.current}/${reconnectAttempts})`)
          reconnectTimeoutRef.current = setTimeout(() => {
            connect()
          }, reconnectInterval)
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
      }
    } catch (e) {
      console.error('Failed to create WebSocket:', e)
      setConnectionStatus('disconnected')
    }
  }, [setConnected, reconnectAttempts, reconnectInterval])

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }
    reconnectCountRef.current = reconnectAttempts // Prevent reconnection

    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    
    setConnectionStatus('disconnected')
    setConnected(false)
  }, [setConnected, reconnectAttempts])

  const handleMessage = useCallback((data: WebSocketMessage) => {
    switch (data.type) {
      case 'connected':
        console.log('WebSocket handshake complete')
        break

      case 'analytics_update':
        // Update prices
        if (data.prices) {
          setPrices(data.prices)
        }
        // Update analytics
        if (data.analytics) {
          updateAnalytics(data.analytics)
        }
        break

      case 'price':
        if (data.channel === 'prices') {
          const { symbol, price, timestamp } = data as any
          if (symbol && price) {
            useStore.getState().updatePrice(symbol, price, timestamp)
          }
        }
        break

      case 'alert':
        if (data.channel === 'alerts') {
          addTriggeredAlert(data as unknown as AlertTrigger)
        }
        break

      case 'ohlc':
        if (data.channel === 'ohlc') {
          const candle = data as any
          if (candle.symbol) {
            useStore.getState().addCandle(candle.symbol, candle)
          }
        }
        break

      case 'state':
        // Full state update
        if (data.prices) setPrices(data.prices)
        if (data.analytics) updateAnalytics(data.analytics)
        break

      case 'pong':
        // Heartbeat response
        break

      case 'subscribed':
      case 'unsubscribed':
        // Subscription confirmations
        break

      case 'error':
        console.error('WebSocket error:', data.error)
        break
    }
  }, [setPrices, updateAnalytics, addTriggeredAlert])

  const send = useCallback((message: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message))
    }
  }, [])

  const ping = useCallback(() => {
    send({ action: 'ping' })
  }, [send])

  const requestState = useCallback(() => {
    send({ action: 'get_state' })
  }, [send])

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect()
    }

    return () => {
      disconnect()
    }
  }, [autoConnect, connect, disconnect])

  // Heartbeat to keep connection alive
  useEffect(() => {
    if (connectionStatus !== 'connected') return

    const interval = setInterval(() => {
      ping()
    }, 30000) // Every 30 seconds

    return () => clearInterval(interval)
  }, [connectionStatus, ping])

  return {
    connectionStatus,
    isConnected: connectionStatus === 'connected',
    connect,
    disconnect,
    send,
    ping,
    requestState,
  }
}

