import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { toastVariants } from '../animations';

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info
};

export default function Toast({ toast, onDismiss, duration = 4800 }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timeout);
  }, [toast, onDismiss, duration]);

  const Icon = toast ? icons[toast.type] || Info : Info;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={`${toast.type}-${toast.message}`}
          className={`toast toast-${toast.type || 'info'} glass-panel`}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          variants={toastVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <div className="toast-icon-wrap">
            <Icon size={18} aria-hidden="true" />
          </div>
          <div className="toast-message-content">
            {toast.title && <strong className="toast-title">{toast.title}</strong>}
            <span className="toast-text">{toast.message}</span>
          </div>
          <button
            type="button"
            className="toast-close-btn"
            onClick={onDismiss}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
          {/* Animated duration progress bar */}
          <motion.div
            className="toast-progress-bar"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: duration / 1000, ease: 'linear' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
