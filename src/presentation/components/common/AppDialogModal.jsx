import React, { useEffect, useState } from 'react';

export default function AppDialogModal({ dialog, onResolve }) {
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    if (dialog?.mode === 'prompt') {
      setInputValue(dialog.defaultValue ?? '');
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (dialog.mode === 'confirm') onResolve(false);
        else if (dialog.mode === 'prompt') onResolve(null);
        else onResolve(undefined);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, onResolve]);

  if (!dialog) return null;

  const isDanger = dialog.variant === 'danger';
  const isWarning = dialog.variant === 'warning';
  const isError = dialog.variant === 'error';

  const iconName = isDanger
    ? 'delete_forever'
    : isError
      ? 'error'
      : isWarning
        ? 'warning'
        : dialog.mode === 'prompt'
          ? 'link'
          : 'info';

  const iconBgClass = isDanger || isError
    ? 'bg-rose-100 text-rose-600'
    : isWarning
      ? 'bg-amber-100 text-amber-600'
      : 'bg-emerald-100 text-[#005c55]';

  const confirmBtnClass = isDanger || isError
    ? 'bg-[#ba1a1a] hover:bg-rose-700 text-white shadow-rose-500/20'
    : isWarning
      ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-500/20'
      : 'bg-[#005c55] hover:bg-[#007952] text-white shadow-[#005c55]/20';

  const handleBackdropClick = () => {
    if (dialog.mode === 'confirm') onResolve(false);
    else if (dialog.mode === 'prompt') onResolve(null);
    else onResolve(undefined);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (dialog.mode === 'confirm') onResolve(true);
    else if (dialog.mode === 'prompt') onResolve(inputValue);
    else onResolve(undefined);
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={handleBackdropClick}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconBgClass}`}>
              <span className="material-symbols-outlined text-[24px]">{iconName}</span>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                {dialog.title || 'Thông báo'}
              </h3>
              {dialog.message && (
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">
                  {dialog.message}
                </p>
              )}
            </div>
          </div>

          {dialog.mode === 'prompt' && (
            <div className="pt-1">
              {dialog.label && (
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {dialog.label}
                </label>
              )}
              <input
                type="text"
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={dialog.placeholder || ''}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-[#005c55] focus:ring-2 focus:ring-[#005c55]/15 outline-none transition-all"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          {dialog.mode !== 'alert' && (
            <button
              type="button"
              onClick={handleBackdropClick}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {dialog.cancelText || 'Hủy bỏ'}
            </button>
          )}
          <button
            type="submit"
            autoFocus={dialog.mode !== 'prompt'}
            className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer ${confirmBtnClass}`}
          >
            {dialog.confirmText || (dialog.mode === 'alert' ? 'Đã hiểu' : 'Xác nhận')}
          </button>
        </div>
      </form>
    </div>
  );
}
