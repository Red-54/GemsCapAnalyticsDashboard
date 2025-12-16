'use client'

import { useState, useCallback, useEffect } from 'react'
import { useStore } from '@/stores/store'
import { api } from '@/lib/api'
import type { Alert, AlertCreate } from '@/types'

interface UseAlertsOptions {
  autoFetch?: boolean
}

export function useAlertsData(options: UseAlertsOptions = {}) {
  const { autoFetch = true } = options

  const { alerts, setAlerts, addAlert, removeAlert, updateAlert } = useStore()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchAlerts = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await api.getAlerts()
      setAlerts(response.alerts)
      return response.alerts
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to fetch alerts'
      setError(message)
      return []
    } finally {
      setLoading(false)
    }
  }, [setAlerts])

  const createAlert = useCallback(async (alertData: AlertCreate) => {
    try {
      setLoading(true)
      setError(null)
      const alert = await api.createAlert(alertData)
      addAlert(alert)
      return alert
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to create alert'
      setError(message)
      throw e
    } finally {
      setLoading(false)
    }
  }, [addAlert])

  const deleteAlert = useCallback(async (id: number) => {
    try {
      setLoading(true)
      setError(null)
      await api.deleteAlert(id)
      removeAlert(id)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to delete alert'
      setError(message)
      throw e
    } finally {
      setLoading(false)
    }
  }, [removeAlert])

  const toggleAlert = useCallback(async (id: number) => {
    try {
      const result = await api.toggleAlert(id)
      updateAlert(id, { is_active: result.is_active })
      return result
    } catch (e) {
      console.error('Failed to toggle alert:', e)
      throw e
    }
  }, [updateAlert])

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch) {
      fetchAlerts()
    }
  }, [autoFetch, fetchAlerts])

  return {
    alerts,
    loading,
    error,
    fetchAlerts,
    createAlert,
    deleteAlert,
    toggleAlert,
  }
}

