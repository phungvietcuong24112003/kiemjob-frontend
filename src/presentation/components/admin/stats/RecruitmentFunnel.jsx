import React from 'react';
import WidgetCard from './WidgetCard';
import { formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';

export default function RecruitmentFunnel({ data, loading, error, onRetry }) {
  const hasData =
    data && (data.views > 0 || data.applications > 0 || data.interviews > 0 || data.hired > 0);

  const maxVal = Math.max(data?.views || 0, data?.applications || 0, 1);

  const stages = [
    {
      label: 'Lượt xem tin (ứng viên đã đăng nhập)',
      count: data?.views ?? 0,
      rateLabel: '100%',
      color: 'bg-[#1e2536]',
    },
    {
      label: 'Nộp CV ứng tuyển',
      count: data?.applications ?? 0,
      rateLabel: `${data?.viewToApplyRate ?? 0}% từ lượt xem`,
      color: 'bg-[#005c55]',
    },
    {
      label: 'Phỏng vấn',
      count: data?.interviews ?? 0,
      rateLabel: `${data?.applyToInterviewRate ?? 0}% từ nộp CV`,
      color: 'bg-indigo-600',
    },
    {
      label: 'Trúng tuyển',
      count: data?.hired ?? 0,
      rateLabel: `${data?.interviewToHiredRate ?? 0}% từ phỏng vấn`,
      color: 'bg-emerald-600',
    },
  ];

  return (
    <WidgetCard
      title="Phễu tuyển dụng"
      subtitle="Lưu ý: Lượt xem chỉ tính ứng viên đã đăng nhập (candidate_job_interactions)"
      icon="filter_alt"
      loading={loading}
      error={error}
      empty={!hasData}
      onRetry={onRetry}
    >
      <div className="space-y-3.5">
        {stages.map((st) => {
          const widthPct = Math.max(6, Math.round((st.count / maxVal) * 100));
          return (
            <div key={st.label} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#131b2e]">{st.label}</span>
                <span className="text-[#6e7977]">
                  <strong className="text-[#131b2e]">{formatVnNumber(st.count)}</strong> ({st.rateLabel})
                </span>
              </div>
              <div className="w-full h-3 bg-[#f2f3ff] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${st.color}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}

        <div className="pt-2 border-t border-[#f2f3ff] flex items-center justify-between text-[12px]">
          <span className="text-[#6e7977]">Tỷ lệ chuyển đổi tổng (Xem → Trúng tuyển)</span>
          <span className="font-bold text-[#005c55]">{data?.overallConversionRate ?? 0}%</span>
        </div>
      </div>
    </WidgetCard>
  );
}
