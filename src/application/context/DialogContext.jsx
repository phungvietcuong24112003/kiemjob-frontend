import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AppDialogModal from '../../presentation/components/common/AppDialogModal';

const DialogContext = createContext(null);

export const DIALOG_ALERT_EVENT = 'kiemjob:dialog-alert';

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const openDialog = useCallback((config) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog(config);
    });
  }, []);

  const handleResolve = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback(
    (options) => {
      const normalized = typeof options === 'string' ? { message: options } : (options || {});
      return openDialog({
        mode: 'confirm',
        title: normalized.title || 'Xác nhận thao tác',
        message: normalized.message || '',
        confirmText: normalized.confirmText || 'Xác nhận',
        cancelText: normalized.cancelText || 'Hủy bỏ',
        variant: normalized.variant || 'danger',
      });
    },
    [openDialog]
  );

  const alert = useCallback(
    (options) => {
      const normalized = typeof options === 'string' ? { message: options } : (options || {});
      return openDialog({
        mode: 'alert',
        title: normalized.title || 'Thông báo',
        message: normalized.message || '',
        confirmText: normalized.confirmText || 'Đã hiểu',
        variant: normalized.variant || 'info',
      });
    },
    [openDialog]
  );

  const prompt = useCallback(
    (options) => {
      const normalized = typeof options === 'string' ? { label: options } : (options || {});
      return openDialog({
        mode: 'prompt',
        title: normalized.title || 'Nhập thông tin',
        message: normalized.message || '',
        label: normalized.label || '',
        defaultValue: normalized.defaultValue || '',
        placeholder: normalized.placeholder || '',
        confirmText: normalized.confirmText || 'Xác nhận',
        cancelText: normalized.cancelText || 'Hủy bỏ',
        variant: normalized.variant || 'primary',
      });
    },
    [openDialog]
  );

  useEffect(() => {
    const handleGlobalAlert = (e) => {
      const detail = e?.detail || {};
      alert(detail);
    };
    window.addEventListener(DIALOG_ALERT_EVENT, handleGlobalAlert);
    return () => window.removeEventListener(DIALOG_ALERT_EVENT, handleGlobalAlert);
  }, [alert]);

  return (
    <DialogContext.Provider value={{ confirm, alert, prompt }}>
      {children}
      <AppDialogModal dialog={dialog} onResolve={handleResolve} />
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}
