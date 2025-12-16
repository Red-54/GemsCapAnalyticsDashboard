'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Plus, Trash2, ToggleLeft, ToggleRight, AlertTriangle, Zap } from 'lucide-react'
import { Card, CardHeader, NeonCard } from '@/components/ui/Card'
import { Button, IconButton } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/Modal'
import { useAlertsData } from '@/hooks/useAlerts'
import { cn } from '@/lib/utils'
import { AlertForm } from './AlertForm'
import type { Alert } from '@/types'

export function AlertList() {
  const { alerts, loading, toggleAlert, deleteAlert, fetchAlerts } = useAlertsData()
  const [showForm, setShowForm] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async (id: number) => {
    setDeleting(true)
    try {
      await deleteAlert(id)
      setDeleteConfirm(null)
    } catch (e) {
      console.error('Failed to delete alert:', e)
    } finally {
      setDeleting(false)
    }
  }

  const handleFormSuccess = () => {
    fetchAlerts()
  }

  return (
    <Card variant="animated" className="h-full">
      <CardHeader
        icon={<Bell className="w-4 h-4" />}
        action={
          <Button
            onClick={() => setShowForm(true)}
            variant="neon"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
          >
            Add
          </Button>
        }
      >
        Alerts
      </CardHeader>

      <div className="space-y-3 max-h-[320px] overflow-y-auto scrollbar-thin">
        <AnimatePresence mode="popLayout">
          {loading && alerts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8"
            >
              <div className="w-12 h-12 mx-auto rounded-xl bg-accent-cyan/10 flex items-center justify-center mb-3">
                <Bell className="w-6 h-6 text-accent-cyan animate-pulse" />
              </div>
              <p className="text-text-secondary text-sm">Loading alerts...</p>
            </motion.div>
          ) : alerts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8"
            >
              <div className="w-12 h-12 mx-auto rounded-xl bg-accent-purple/10 flex items-center justify-center mb-3">
                <Zap className="w-6 h-6 text-accent-purple" />
              </div>
              <p className="text-text-secondary text-sm font-medium">No alerts configured</p>
              <p className="text-text-secondary/60 text-xs mt-1">Click "Add" to create your first alert</p>
            </motion.div>
          ) : (
            alerts.map((alert, index) => (
              <AlertItem
                key={alert.id}
                alert={alert}
                index={index}
                onToggle={() => toggleAlert(alert.id)}
                onDelete={() => setDeleteConfirm(alert.id)}
              />
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Add Alert Form Modal */}
      <AlertForm 
        isOpen={showForm} 
        onClose={() => setShowForm(false)} 
        onSuccess={handleFormSuccess}
      />

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={deleteConfirm !== null}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => deleteConfirm && handleDelete(deleteConfirm)}
        title="Delete Alert"
        message="Are you sure you want to delete this alert? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        loading={deleting}
      />
    </Card>
  )
}

interface AlertItemProps {
  alert: Alert
  index: number
  onToggle: () => void
  onDelete: () => void
}

function AlertItem({ alert, index, onToggle, onDelete }: AlertItemProps) {
  const ruleTypeConfig: Record<string, { label: string; color: 'cyan' | 'purple' | 'pink' | 'green' }> = {
    zscore_above: { label: 'Z-Score >', color: 'cyan' },
    zscore_below: { label: 'Z-Score <', color: 'pink' },
    price_above: { label: 'Price >', color: 'green' },
    price_below: { label: 'Price <', color: 'purple' },
    spread_above: { label: 'Spread >', color: 'cyan' },
    spread_below: { label: 'Spread <', color: 'purple' },
    correlation_below: { label: 'Correlation <', color: 'pink' },
  }

  const config = ruleTypeConfig[alert.rule_type] || { label: alert.rule_type, color: 'cyan' }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 20, scale: 0.95 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        'group relative flex items-center justify-between p-4 rounded-xl',
        'bg-white/[0.02] border border-white/5',
        'hover:bg-white/[0.05] hover:border-white/10',
        'transition-all duration-300',
        !alert.is_active && 'opacity-50'
      )}
    >
      {/* Active indicator */}
      {alert.is_active && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full bg-gradient-to-b from-accent-cyan to-accent-purple" />
      )}
      
      <div className="flex items-center gap-4">
        <motion.button
          onClick={onToggle}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="relative"
        >
          {alert.is_active ? (
            <ToggleRight className="w-6 h-6 text-success" />
          ) : (
            <ToggleLeft className="w-6 h-6 text-text-secondary hover:text-text-primary transition-colors" />
          )}
        </motion.button>
        
        <div>
          <div className="text-sm font-semibold text-text-primary">{alert.name}</div>
          <div className="flex items-center gap-2 mt-1">
            <span className={cn(
              'text-xs font-mono px-2 py-0.5 rounded-md',
              config.color === 'cyan' && 'bg-accent-cyan/10 text-accent-cyan',
              config.color === 'purple' && 'bg-accent-purple/10 text-accent-purple',
              config.color === 'pink' && 'bg-accent-pink/10 text-accent-pink',
              config.color === 'green' && 'bg-success/10 text-success',
            )}>
              {config.label} {alert.threshold}
            </span>
            {alert.symbol && (
              <span className="text-xs text-text-secondary">
                {alert.symbol.toUpperCase()}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Badge
          variant={alert.is_active ? 'success' : 'default'}
          size="sm"
          glow={alert.is_active}
        >
          {alert.is_active ? 'Active' : 'Off'}
        </Badge>
        <motion.button
          whileHover={{ scale: 1.1, color: '#ef4444' }}
          whileTap={{ scale: 0.9 }}
          onClick={onDelete}
          className="p-2 rounded-lg text-text-secondary hover:bg-danger/10 transition-colors opacity-0 group-hover:opacity-100"
        >
          <Trash2 className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.div>
  )
}
