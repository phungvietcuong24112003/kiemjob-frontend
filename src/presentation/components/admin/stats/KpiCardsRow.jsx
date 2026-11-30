import React from 'react';
import { formatVnCurrency, formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';

function DeltaBadge({ percent }) {
  if (percent === null || percent === undefined) return null;
  const isPositive = percent >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
        isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      <span className="material-symbols-outlined text-[13px]">
        {isPositive ? 'trending_up' : 'trending_down'}
      </span>
      {isPositive ? '+' : ''}
      {percent}%
    </span>
  );
}

export default function KpiCardsRow({ data, loading, error, onRetry }) {
  if (error) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[#ba1a1a] text-[13px] font-medium">
          <span className="material-symbols-outlined text-[18px]">error_outline</span>
          <span>{error}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 bg-[#f2f3ff] text-[#005c55] rounded-lg text-[12px] font-semibold cursor-pointer"
          >
            Thử lại
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-xl border border-[#eaedff] p-3.5 animate-pulse space-y-2.5"
          >
            <div className="h-3 bg-[#f2f3ff] rounded w-2/3" />
            <div className="h-6 bg-[#f2f3ff] rounded w-1/2" />
            <div className="h-3 bg-[#f2f3ff] rounded w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Doanh thu trong kỳ',
      value: formatVnCurrency(data?.revenue?.value ?? 0),
      delta: data?.revenue?.changePercent,
      icon: 'payments',
      accent: 'text-[#005c55]',
    },
    {
      label: 'Giao dịch thành công',
      value: formatVnNumber(data?.successfulTransactions?.value ?? 0),
      delta: data?.successfulTransactions?.changePercent,
      icon: 'receipt_long',
      accent: 'text-teal-700',
    },
    {
      label: 'Công ty mới đăng ký',
      value: formatVnNumber(data?.newCompanies?.value ?? 0),
      delta: data?.newCompanies?.changePercent,
      icon: 'apartment',
      accent: 'text-indigo-700',
    },
    {
      label: 'Tin tuyển dụng mới',
      value: formatVnNumber(data?.newJobPosts?.value ?? 0),
      delta: data?.newJobPosts?.changePercent,
      icon: 'work',
      accent: 'text-blue-700',
    },
    {
      label: 'Tổng lượt nộp CV',
      value: formatVnNumber(data?.totalApplications?.value ?? 0),
      delta: data?.totalApplications?.changePercent,
      icon: 'description',
      accent: 'text-amber-700',
    },
    {
      label: 'Ứng viên được tuyển',
      value: formatVnNumber(data?.hiredCandidates?.value ?? 0),
      delta: data?.hiredCandidates?.changePercent,
      icon: 'how_to_reg',
      accent: 'text-emerald-700',
    },
  ];

  const applyToInterview = data?.applyToInterviewRate ?? 0;
  const interviewToHired = data?.interviewToHiredRate ?? 0;
  const applyToHired = data?.applyToHiredRate ?? 0;
  const prevApplyToHired = data?.prevApplyToHiredRate ?? 0;
  const conversionDiff = Math.round((applyToHired - prevApplyToHired) * 10) / 10;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
      {cards.map((c) => (
        <div
          key={c.label}
          className="bg-white rounded-xl border border-[#eaedff] p-3.5 shadow-xs flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-[#6e7977] uppercase tracking-wider leading-snug">
              {c.label}
            </span>
            <span className={`material-symbols-outlined text-[18px] shrink-0 ${c.accent}`}>
              {c.icon}
            </span>
          </div>
          <div className="text-[18px] font-bold text-[#131b2e] break-all">{c.value}</div>
          <div className="flex items-center justify-between gap-1 text-[11px] text-[#6e7977]">
            <DeltaBadge percent={c.delta} />
            <span>so với kỳ trước</span>
          </div>
        </div>
      ))}

      {/* Thẻ 7: Tỷ lệ chuyển đổi */}
      <div className="bg-white rounded-xl border border-[#eaedff] p-3.5 shadow-xs flex flex-col justify-between gap-2">
        <div className="flex items-start justify-between gap-1.5">
          <span className="text-[11px] font-semibold text-[#6e7977] uppercase tracking-wider leading-snug">
            Chuyển đổi CV → PV → Tuyển
          </span>
          <span className="material-symbols-outlined text-[18px] shrink-0 text-purple-700">
            conversion_path
          </span>
        </div>
        <div className="text-[15px] font-bold text-[#131b2e]">
          {applyToInterview}% → {interviewToHired}%
        </div>
        <div className="flex items-center justify-between gap-1 text-[11px] text-[#6e7977]">
          <DeltaBadge percent={conversionDiff} />
          <span>Tổng: {applyToHired}%</span>
        </div>
      </div>
    </div>
  );
}
