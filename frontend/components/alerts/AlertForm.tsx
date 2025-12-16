'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Select, Input, NumberInput } from '@/components/ui/Select'
import { Button, NeonPill } from '@/components/ui/Button'
import { Modal, ModalFooter } from '@/components/ui/Modal'
import { useAlertsData } from '@/hooks/useAlerts'
import { 
  Bell, TrendingUp, TrendingDown, DollarSign, Activity, 
  GitCompare, Target, ArrowUpCircle, ArrowDownCircle 
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AlertRuleType, AlertCondition } from '@/types'

const ruleTypes = [
  { 
    value: 'zscore_above', 
    label: 'Z-Score Above', 
    icon: <ArrowUpCircle className="w-4 h-4" />,
    description: 'Alert when z-score exceeds threshold',
    color: 'cyan',
    defaultThreshold: 2,
  },
  { 
    value: 'zscore_below', 
    label: 'Z-Score Below', 
    icon: <ArrowDownCircle className="w-4 h-4" />,
    description: 'Alert when z-score drops below threshold',
    color: 'pink',
    defaultThreshold: -2,
  },
  { 
    value: 'price_above', 
    label: 'Price Above', 
    icon: <TrendingUp className="w-4 h-4" />,
    description: 'Alert when price exceeds level',
    color: 'green',
    defaultThreshold: 100000,
  },
  { 
    value: 'price_below', 
    label: 'Price Below', 
    icon: <TrendingDown className="w-4 h-4" />,
    description: 'Alert when price drops below level',
    color: 'purple',
    defaultThreshold: 50000,
  },
  { 
    value: 'spread_above', 
    label: 'Spread Above', 
    icon: <GitCompare className="w-4 h-4" />,
    description: 'Alert on spread expansion',
    color: 'cyan',
    defaultThreshold: 100,
  },
  { 
    value: 'spread_below', 
    label: 'Spread Below', 
    icon: <GitCompare className="w-4 h-4" />,
    description: 'Alert on spread contraction',
    color: 'purple',
    defaultThreshold: -100,
  },
  { 
    value: 'correlation_below', 
    label: 'Correlation Drop', 
    icon: <Activity className="w-4 h-4" />,
    description: 'Alert when correlation weakens',
    color: 'pink',
    defaultThreshold: 0.5,
  },
]

const conditionOptions = [
  { value: 'gt', label: 'Greater Than', symbol: '>' },
  { value: 'lt', label: 'Less Than', symbol: '<' },
  { value: 'gte', label: 'Greater or Equal', symbol: '≥' },
  { value: 'lte', label: 'Less or Equal', symbol: '≤' },
  { value: 'crosses_above', label: 'Crosses Above', symbol: '↗' },
  { value: 'crosses_below', label: 'Crosses Below', symbol: '↘' },
]

const symbolOptions = [
  { value: '', label: 'Any / Pair Metrics' },
  { value: 'btcusdt', label: 'BTC/USDT' },
  { value: 'ethusdt', label: 'ETH/USDT' },
]

interface AlertFormProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export function AlertForm({ isOpen, onClose, onSuccess }: AlertFormProps) {
  const { createAlert, loading } = useAlertsData({ autoFetch: false })
  
  const [name, setName] = useState('')
  const [ruleType, setRuleType] = useState<AlertRuleType>('zscore_above')
  const [condition, setCondition] = useState<AlertCondition>('gt')
  const [threshold, setThreshold] = useState(2)
  const [symbol, setSymbol] = useState('')
  const [error, setError] = useState('')

  const selectedRule = ruleTypes.find(r => r.value === ruleType)

  const handleRuleTypeChange = (value: string) => {
    setRuleType(value as AlertRuleType)
    const rule = ruleTypes.find(r => r.value === value)
    if (rule) {
      setThreshold(rule.defaultThreshold)
      setCondition(value.includes('above') ? 'gt' : 'lt')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('Please enter a name for the alert')
      return
    }

    try {
      await createAlert({
        name: name.trim(),
        rule_type: ruleType,
        condition,
        threshold,
        symbol: symbol || undefined,
      })
      
      // Reset form
      setName('')
      setRuleType('zscore_above')
      setCondition('gt')
      setThreshold(2)
      setSymbol('')
      setError('')
      
      onSuccess?.()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create alert')
    }
  }

  const handleClose = () => {
    setName('')
    setRuleType('zscore_above')
    setCondition('gt')
    setThreshold(2)
    setSymbol('')
    setError('')
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Alert"
      subtitle="Set up automated notifications for market conditions"
      icon={<Bell className="w-6 h-6" />}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Alert Name */}
        <div>
          <Input
            label="Alert Name"
            value={name}
            onChange={setName}
            placeholder="e.g., Z-Score Entry Signal"
            icon={<Bell className="w-4 h-4" />}
          />
        </div>

        {/* Rule Type Selection */}
        <div>
          <label className="block text-sm font-semibold text-text-primary mb-4 uppercase tracking-wider">
            Alert Type
          </label>
          <div className="grid grid-cols-2 gap-3">
            {ruleTypes.map((rule, index) => (
              <motion.button
                key={rule.value}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => handleRuleTypeChange(rule.value)}
                className={cn(
                  'relative p-4 rounded-xl text-left transition-all duration-300',
                  'border-2 hover:scale-[1.02]',
                  ruleType === rule.value
                    ? 'border-accent-cyan bg-accent-cyan/10 shadow-[0_0_20px_rgba(0,212,255,0.2)]'
                    : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-lg flex items-center justify-center mb-3',
                  'bg-gradient-to-br',
                  rule.color === 'cyan' && 'from-accent-cyan/20 to-accent-cyan/5 text-accent-cyan',
                  rule.color === 'purple' && 'from-accent-purple/20 to-accent-purple/5 text-accent-purple',
                  rule.color === 'pink' && 'from-accent-pink/20 to-accent-pink/5 text-accent-pink',
                  rule.color === 'green' && 'from-success/20 to-success/5 text-success',
                )}>
                  {rule.icon}
                </div>
                <p className="font-bold text-text-primary text-sm mb-1">{rule.label}</p>
                <p className="text-xs text-text-secondary leading-relaxed">{rule.description}</p>
                
                {ruleType === rule.value && (
                  <motion.div
                    layoutId="selected-rule"
                    className="absolute inset-0 border-2 border-accent-cyan rounded-xl pointer-events-none"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Condition and Threshold Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Condition Selection */}
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-3 uppercase tracking-wider">
              Condition
            </label>
            <div className="flex flex-wrap gap-2">
              {conditionOptions.slice(0, 4).map((opt) => (
                <NeonPill
                  key={opt.value}
                  type="button"
                  color={condition === opt.value ? 'cyan' : 'purple'}
                  active={condition === opt.value}
                  onClick={() => setCondition(opt.value as AlertCondition)}
                >
                  <span className="flex items-center gap-1.5 text-xs">
                    <span className="font-mono font-bold">{opt.symbol}</span>
                    <span>{opt.label}</span>
                  </span>
                </NeonPill>
              ))}
            </div>
          </div>

          {/* Threshold Value */}
          <div>
            <NumberInput
              label="Threshold Value"
              value={threshold}
              onChange={setThreshold}
              min={-1000000}
              max={1000000}
              step={ruleType.includes('zscore') ? 0.1 : ruleType.includes('correlation') ? 0.01 : 100}
            />
          </div>
        </div>

        {/* Symbol Select (for price alerts) */}
        {(ruleType === 'price_above' || ruleType === 'price_below') && (
          <div>
            <Select
              label="Symbol"
              options={symbolOptions}
              value={symbol}
              onChange={setSymbol}
              icon={<Target className="w-4 h-4" />}
            />
          </div>
        )}

        {/* Error Message */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-xl p-4"
          >
            {error}
          </motion.div>
        )}

        {/* Summary Preview */}
        {name && selectedRule && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-5 rounded-xl bg-gradient-to-br from-accent-cyan/10 to-accent-purple/10 border-2 border-accent-cyan/20"
          >
            <p className="text-xs font-bold text-accent-cyan uppercase tracking-wider mb-3 flex items-center gap-2">
              <Bell className="w-3 h-3" />
              Preview
            </p>
            <div className="flex items-center gap-4">
              <div className={cn(
                'w-12 h-12 rounded-xl flex items-center justify-center',
                'bg-gradient-to-br from-accent-cyan/30 to-accent-purple/30 text-white shadow-lg'
              )}>
                {selectedRule.icon}
              </div>
              <div className="flex-1">
                <p className="font-bold text-text-primary text-base mb-1">{name}</p>
                <p className="text-sm text-text-secondary font-mono">
                  {selectedRule.label} {conditionOptions.find(c => c.value === condition)?.symbol} {threshold}
                  {symbol && ` • ${symbol.toUpperCase()}`}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Footer Actions */}
        <ModalFooter>
          <Button 
            variant="secondary" 
            onClick={handleClose}
            disabled={loading}
            type="button"
          >
            Cancel
          </Button>
          <Button 
            variant="gradient" 
            type="submit"
            loading={loading}
            icon={<Bell className="w-4 h-4" />}
          >
            Create Alert
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
