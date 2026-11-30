import React from 'react';

export default function WidgetCard({
  title,
  subtitle,
  icon,
  loading,
  error,
  empty,
  emptyMessage = 'Chưa có dữ liệu trong khoảng thời gian đã chọn.',
  onRetry,
  actions,
  children,
  className = '',
}) {
  return (
    <section
      className={`bg-white rounded-xl border border-[#eaedff] shadow-xs flex flex-col overflow-hidden ${className}`}
    >
      <div className="px-4 py-3 border-b border-[#f2f3ff] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="material-symbols-outlined text-[18px] text-[#005c55] shrink-0">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-[14px] font-bold text-[#131b2e] truncate">{title}</h2>
            {subtitle && (
              <p className="text-[11px] text-[#6e7977] truncate">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-center">
        {loading ? (
          <div className="space-y-3 animate-pulse py-2">
            <div className="h-4 bg-[#f2f3ff] rounded w-1/3" />
            <div className="h-32 bg-[#f2f3ff] rounded-lg w-full" />
            <div className="h-3 bg-[#f2f3ff] rounded w-2/3" />
          </div>
        ) : error ? (
          <div className="py-8 text-center space-y-2">
            <span className="material-symbols-outlined text-[28px] text-[#ba1a1a]">
              error_outline
            </span>
            <p className="text-[13px] text-[#ba1a1a] font-medium">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-semibold text-[#005c55] bg-[#f2f3ff] hover:bg-[#eaedff] rounded-lg transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">refresh</span>
                Thử lại
              </button>
            )}
          </div>
        ) : empty ? (
          <div className="py-10 text-center space-y-1.5 text-[#6e7977]">
            <span className="material-symbols-outlined text-[28px] text-slate-300">
              inbox
            </span>
            <p className="text-[13px]">{emptyMessage}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
