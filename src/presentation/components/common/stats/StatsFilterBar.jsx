import React from 'react';
import { DATE_PRESETS } from '../../../../infrastructure/utils/dateRangeUtils';

export default function StatsFilterBar({
  preset,
  onPresetChange,
  customRange,
  onCustomRangeChange,
  onApplyCustomRange,
  onRefresh,
  lastUpdated,
  isRefreshing,
}) {
  return (
    <div className="bg-white rounded-xl border border-[#eaedff] p-3.5 shadow-xs space-y-3">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onPresetChange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#005c55] text-white shadow-2xs'
                    : 'bg-[#f2f3ff] text-[#3e4947] hover:bg-[#eaedff]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastUpdated && (
            <span className="text-[12px] text-[#6e7977] font-medium">
              Cập nhật lúc <strong className="text-[#131b2e]">{lastUpdated}</strong> (GMT+7)
            </span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#f2f3ff] border border-[#eaedff] text-[#005c55] rounded-lg text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <span
              className={`material-symbols-outlined text-[16px] ${
                isRefreshing ? 'animate-spin' : ''
              }`}
            >
              refresh
            </span>
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {preset === 'custom' && (
        <div className="pt-2.5 border-t border-[#f2f3ff] flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#6e7977] mb-1">
              Từ ngày
            </label>
            <input
              type="date"
              value={customRange.from}
              max={customRange.to || undefined}
              onChange={(e) => onCustomRangeChange({ ...customRange, from: e.target.value })}
              className="px-2.5 py-1.5 text-[12px] border border-[#eaedff] rounded-lg bg-[#faf8ff] text-[#131b2e] focus:outline-none focus:border-[#005c55]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6e7977] mb-1">
              Đến ngày
            </label>
            <input
              type="date"
              value={customRange.to}
              min={customRange.from || undefined}
              onChange={(e) => onCustomRangeChange({ ...customRange, to: e.target.value })}
              className="px-2.5 py-1.5 text-[12px] border border-[#eaedff] rounded-lg bg-[#faf8ff] text-[#131b2e] focus:outline-none focus:border-[#005c55]"
            />
          </div>
          <button
            type="button"
            onClick={onApplyCustomRange}
            className="px-3.5 py-1.5 bg-[#005c55] hover:bg-[#004a44] text-white text-[12px] font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Áp dụng
          </button>
        </div>
      )}
    </div>
  );
}
