'use client'

import { ReactNode, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IconButton, Button } from './Button'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  icon?: ReactNode
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
  showCloseButton?: boolean
  closeOnBackdropClick?: boolean
  className?: string
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  full: 'max-w-4xl',
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnBackdropClick = true,
  className,
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
  }, [onClose])

  useEffect(() => {
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [handleEscape])

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          {/* Backdrop with blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeOnBackdropClick ? onClose : undefined}
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 30 }}
            transition={{ 
              type: 'spring', 
              stiffness: 350, 
              damping: 30,
              mass: 0.8,
            }}
            className={cn(
              'relative w-full max-h-[90vh] overflow-y-auto',
              'modal-content',
              sizeClasses[size],
              className
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Animated border glow */}
            <div className="absolute -inset-[1px] rounded-[21px] bg-gradient-to-br from-accent-cyan/30 via-accent-purple/30 to-accent-pink/30 blur-sm opacity-50" />
            
            {/* Main content container */}
            <div className="relative rounded-[20px] bg-gradient-to-br from-bg-secondary/98 to-bg-tertiary/98 backdrop-blur-xl border border-white/10 overflow-hidden">
              
              {/* Decorative top glow */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-accent-cyan/50 to-transparent" />
              
              {/* Header */}
              {(title || showCloseButton) && (
                <div className="relative px-6 pt-6 pb-4">
                  <div className="flex items-start gap-4">
                    {/* Icon */}
                    {icon && (
                      <motion.div 
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.1 }}
                        className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 border border-white/10 flex items-center justify-center"
                      >
                        <div className="text-accent-cyan">
                          {icon}
                        </div>
                      </motion.div>
                    )}
                    
                    {/* Title & Subtitle */}
                    <div className="flex-1 min-w-0">
                      {title && (
                        <motion.h2 
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.05 }}
                          className="text-xl font-bold text-text-primary"
                        >
                          {title}
                        </motion.h2>
                      )}
                      {subtitle && (
                        <motion.p 
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 }}
                          className="mt-1 text-sm text-text-secondary"
                        >
                          {subtitle}
                        </motion.p>
                      )}
                    </div>
                    
                    {/* Close Button */}
                    {showCloseButton && (
                      <motion.button
                        initial={{ opacity: 0, rotate: -90 }}
                        animate={{ opacity: 1, rotate: 0 }}
                        whileHover={{ scale: 1.1, rotate: 90 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={onClose}
                        className={cn(
                          'flex-shrink-0 p-2 rounded-xl',
                          'text-text-secondary hover:text-text-primary',
                          'bg-white/5 hover:bg-white/10',
                          'border border-white/5 hover:border-white/10',
                          'transition-colors duration-200'
                        )}
                      >
                        <X className="w-5 h-5" />
                      </motion.button>
                    )}
                  </div>
                </div>
              )}

              {/* Content */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="px-6 pb-6"
              >
                {children}
              </motion.div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )

  // Render modal in a portal to escape parent component's DOM hierarchy
  if (typeof window !== 'undefined') {
    return createPortal(modalContent, document.body)
  }
  
  return modalContent
}

interface ModalFooterProps {
  children: ReactNode
  className?: string
}

export function ModalFooter({ children, className }: ModalFooterProps) {
  return (
    <div className={cn(
      'flex items-center justify-end gap-3 pt-6 mt-6',
      'border-t border-white/5',
      className
    )}>
      {children}
    </div>
  )
}

interface ConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'primary' | 'warning'
  loading?: boolean
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary',
  loading = false,
}: ConfirmModalProps) {
  const icons = {
    danger: <AlertTriangle className="w-6 h-6 text-danger" />,
    primary: <CheckCircle className="w-6 h-6 text-accent-cyan" />,
    warning: <Info className="w-6 h-6 text-warning" />,
  }

  const iconBgColors = {
    danger: 'from-danger/20 to-danger/5',
    primary: 'from-accent-cyan/20 to-accent-cyan/5',
    warning: 'from-warning/20 to-warning/5',
  }

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      size="sm"
      showCloseButton={false}
    >
      <div className="text-center">
        {/* Icon */}
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className={cn(
            'w-16 h-16 mx-auto mb-4 rounded-2xl',
            'bg-gradient-to-br border border-white/10',
            'flex items-center justify-center',
            iconBgColors[variant]
          )}
        >
          {icons[variant]}
        </motion.div>

        {/* Title */}
        <h3 className="text-lg font-bold text-text-primary mb-2">{title}</h3>
        
        {/* Message */}
        <p className="text-text-secondary text-sm mb-6 max-w-[280px] mx-auto">{message}</p>

        {/* Actions */}
        <div className="flex gap-3 justify-center">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'gradient'}
            onClick={() => {
              onConfirm()
              onClose()
            }}
            loading={loading}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

interface AlertModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  message: string
  type?: 'success' | 'error' | 'warning' | 'info'
}

export function AlertModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'info',
}: AlertModalProps) {
  const configs = {
    success: {
      icon: <CheckCircle className="w-6 h-6" />,
      color: 'text-success',
      bg: 'from-success/20 to-success/5',
    },
    error: {
      icon: <AlertTriangle className="w-6 h-6" />,
      color: 'text-danger',
      bg: 'from-danger/20 to-danger/5',
    },
    warning: {
      icon: <AlertTriangle className="w-6 h-6" />,
      color: 'text-warning',
      bg: 'from-warning/20 to-warning/5',
    },
    info: {
      icon: <Info className="w-6 h-6" />,
      color: 'text-accent-cyan',
      bg: 'from-accent-cyan/20 to-accent-cyan/5',
    },
  }

  const config = configs[type]

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" showCloseButton={false}>
      <div className="text-center">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className={cn(
            'w-16 h-16 mx-auto mb-4 rounded-2xl',
            'bg-gradient-to-br border border-white/10',
            'flex items-center justify-center',
            config.bg,
            config.color
          )}
        >
          {config.icon}
        </motion.div>
        <h3 className="text-lg font-bold text-text-primary mb-2">{title}</h3>
        <p className="text-text-secondary text-sm mb-6">{message}</p>
        <Button variant="gradient" onClick={onClose} className="min-w-[100px]">
          OK
        </Button>
      </div>
    </Modal>
  )
}
