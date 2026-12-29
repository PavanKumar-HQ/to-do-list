import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  type?: 'info' | 'success' | 'warning' | 'error';
}

interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface PromptOptions {
  title?: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
}

interface ToastContextType {
  showToast: (message: string, options?: { actionLabel?: string; onAction?: () => void; type?: ToastMessage['type'] }) => void;
  confirmAction: (message: string, options?: ConfirmOptions) => Promise<boolean>;
  promptInput: (message: string, options?: PromptOptions) => Promise<string | null>;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const lastToastRef = useRef<{ message: string; timestamp: number }>({ message: '', timestamp: 0 });

  // In-app Confirm Dialog state
  const [confirmState, setConfirmState] = useState<{
    message: string;
    options?: ConfirmOptions;
  } | null>(null);
  const confirmResolverRef = useRef<((val: boolean) => void) | null>(null);

  // In-app Prompt Dialog state
  const [promptState, setPromptState] = useState<{
    message: string;
    options?: PromptOptions;
  } | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const promptResolverRef = useRef<((val: string | null) => void) | null>(null);

  const showToast = useCallback((message: string, options?: { actionLabel?: string; onAction?: () => void; type?: ToastMessage['type'] }) => {
    const now = Date.now();
    if (lastToastRef.current.message === message && now - lastToastRef.current.timestamp < 2000) {
      return;
    }
    lastToastRef.current = { message, timestamp: now };

    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastMessage = {
      id,
      message,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
      type: options?.type || 'info'
    };

    setToasts((prev) => [...prev, newToast]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, options?.actionLabel ? 6000 : 3500);
  }, []);

  const confirmAction = useCallback((message: string, options?: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ message, options });
    });
  }, []);

  const handleConfirmResolve = (result: boolean) => {
    setConfirmState(null);
    confirmResolverRef.current?.(result);
    confirmResolverRef.current = null;
  };

  const promptInput = useCallback((message: string, options?: PromptOptions): Promise<string | null> => {
    return new Promise((resolve) => {
      promptResolverRef.current = resolve;
      setPromptValue(options?.defaultValue || '');
      setPromptState({ message, options });
    });
  }, []);

  const handlePromptResolve = (value: string | null) => {
    setPromptState(null);
    promptResolverRef.current?.(value);
    promptResolverRef.current = null;
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast, confirmAction, promptInput }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast" role="alert">
            <span>{toast.message}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {toast.actionLabel && toast.onAction && (
                <button
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  style={{
                    color: '#60a5fa',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    padding: '4px 6px'
                  }}
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                onClick={() => dismissToast(toast.id)}
                style={{ color: '#9ca3af', padding: '4px', display: 'flex', alignItems: 'center' }}
                aria-label="Dismiss"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* In-App Confirm Dialog (replaces browser window.confirm) */}
      {confirmState && (
        <div className="modal-overlay" onClick={() => handleConfirmResolve(false)} role="dialog" aria-modal="true">
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '380px', padding: '20px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--text-primary)' }}>
              {confirmState.options?.title || 'Confirm Action'}
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 0 18px 0', lineHeight: 1.5 }}>
              {confirmState.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => handleConfirmResolve(false)} className="btn btn-secondary btn-sm">
                {confirmState.options?.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmResolve(true)}
                className={`btn btn-sm ${confirmState.options?.danger !== false ? 'btn-danger' : 'btn-primary'}`}
              >
                {confirmState.options?.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Prompt Dialog (replaces browser window.prompt) */}
      {promptState && (
        <div className="modal-overlay" onClick={() => handlePromptResolve(null)} role="dialog" aria-modal="true">
          <form
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              handlePromptResolve(promptValue);
            }}
            style={{ maxWidth: '400px', padding: '20px' }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--text-primary)' }}>
              {promptState.options?.title || 'Cadence'}
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 0 12px 0' }}>
              {promptState.message}
            </p>
            <input
              type="text"
              autoFocus
              value={promptValue}
              placeholder={promptState.options?.placeholder || ''}
              onChange={(e) => setPromptValue(e.target.value)}
              style={{ width: '100%', marginBottom: '16px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => handlePromptResolve(null)} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                {promptState.options?.confirmLabel || 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
