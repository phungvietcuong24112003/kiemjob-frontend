import React from 'react';
import { Link } from 'react-router-dom';
import WidgetCard from './WidgetCard';
import { formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';
import { exportToCsv } from '../../../../infrastructure/utils/exportCsv';

export default function TopCompaniesTable({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  const handleExport = () => {
    exportToCsv(
      'top-10-cong-ty-tuyen-dung.csv',
      ['Hạng', 'Công ty', 'Số ứng viên tuyển được', 'Số tin đã đăng', 'Số CV nhận được', 'Tỷ lệ tuyển/CV (%)'],
      list.map((c) => [c.rank, c.companyName, c.hiredCount, c.jobCount, c.applicationCount, c.hireRate])
    );
  };

  return (
    <WidgetCard
      title="Top 10 công ty tuyển được nhiều ứng viên nhất"
      subtitle="Xếp hạng theo số ứng viên trúng tuyển (accepted)"
      icon="emoji_events"
      loading={loading}
      error={error}
      empty={list.length === 0}
      onRetry={onRetry}
      actions={
        <button
          type="button"
          disabled={list.length === 0}
          onClick={handleExport}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#f2f3ff] hover:bg-[#eaedff] text-[#005c55] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[14px]">download</span>
          Xuất CSV
        </button>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-[#eaedff] text-[#6e7977] uppercase text-[11px]">
              <th className="py-2 pr-2 font-semibold">#</th>
              <th className="py-2 pr-3 font-semibold">Công ty</th>
              <th className="py-2 px-2 font-semibold text-right">Tuyển được</th>
              <th className="py-2 px-2 font-semibold text-right">Số tin</th>
              <th className="py-2 px-2 font-semibold text-right">CV nhận</th>
              <th className="py-2 pl-2 font-semibold text-right">Tỷ lệ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f3ff]">
            {list.map((item) => (
              <tr key={item.companyId} className="hover:bg-[#faf8ff]">
                <td className="py-2.5 pr-2 font-bold text-[#005c55]">{item.rank}</td>
                <td className="py-2.5 pr-3">
                  <Link
                    to={`/admin/companies?companyId=${item.companyId}`}
                    className="flex items-center gap-2 group"
                  >
                    {item.logoUrl ? (
                      <img
                        src={item.logoUrl}
                        alt={item.companyName}
                        className="w-6 h-6 rounded object-cover border border-[#eaedff] shrink-0"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded bg-[#f2f3ff] text-[#005c55] flex items-center justify-center text-[10px] font-bold shrink-0">
                        {item.companyName?.charAt(0)?.toUpperCase() || 'C'}
                      </div>
                    )}
                    <span className="font-semibold text-[#131b2e] group-hover:text-[#005c55] group-hover:underline line-clamp-1">
                      {item.companyName}
                    </span>
                  </Link>
                </td>
                <td className="py-2.5 px-2 text-right font-bold text-emerald-700">
                  {formatVnNumber(item.hiredCount)}
                </td>
                <td className="py-2.5 px-2 text-right text-[#3e4947]">
                  {formatVnNumber(item.jobCount)}
                </td>
                <td className="py-2.5 px-2 text-right text-[#3e4947]">
                  {formatVnNumber(item.applicationCount)}
                </td>
                <td className="py-2.5 pl-2 text-right font-semibold text-[#131b2e]">
                  {item.hireRate}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WidgetCard>
  );
}
