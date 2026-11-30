import React from 'react';
import { Link } from 'react-router-dom';
import WidgetCard from './WidgetCard';
import { formatVnDate, formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';
import { exportToCsv } from '../../../../infrastructure/utils/exportCsv';

const STATUS_BADGES = {
  open: 'bg-emerald-50 text-emerald-700',
  draft: 'bg-amber-50 text-amber-700',
  closed: 'bg-slate-100 text-slate-600',
  expired: 'bg-rose-50 text-rose-700',
};

export default function TopPostsTable({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  const handleExport = () => {
    exportToCsv(
      'top-10-bai-dang-nhieu-cv.csv',
      ['Hạng', 'Tiêu đề', 'Công ty', 'Ngành nghề', 'Số CV nộp', 'Số được tuyển', 'Ngày đăng', 'Trạng thái'],
      list.map((p) => [
        p.rank,
        p.title,
        p.companyName,
        p.categoryName,
        p.applicationCount,
        p.hiredCount,
        formatVnDate(p.postedAt),
        p.status,
      ])
    );
  };

  return (
    <WidgetCard
      title="Top 10 bài đăng nhiều CV nộp nhất"
      subtitle="Theo số lượt ứng tuyển phát sinh trong kỳ"
      icon="local_fire_department"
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
              <th className="py-2 pr-3 font-semibold">Tin tuyển dụng</th>
              <th className="py-2 px-2 font-semibold">Ngành nghề</th>
              <th className="py-2 px-2 font-semibold text-right">CV nộp</th>
              <th className="py-2 px-2 font-semibold text-right">Tuyển</th>
              <th className="py-2 px-2 font-semibold">Ngày đăng</th>
              <th className="py-2 pl-2 font-semibold">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f3ff]">
            {list.map((item) => (
              <tr key={item.jobId} className="hover:bg-[#faf8ff]">
                <td className="py-2.5 pr-2 font-bold text-[#005c55]">{item.rank}</td>
                <td className="py-2.5 pr-3">
                  <Link
                    to={`/admin/posts?jobId=${item.jobId}`}
                    className="font-semibold text-[#131b2e] hover:text-[#005c55] hover:underline line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <div className="text-[11px] text-[#6e7977] line-clamp-1">{item.companyName}</div>
                </td>
                <td className="py-2.5 px-2 text-[#3e4947]">{item.categoryName}</td>
                <td className="py-2.5 px-2 text-right font-bold text-[#131b2e]">
                  {formatVnNumber(item.applicationCount)}
                </td>
                <td className="py-2.5 px-2 text-right font-semibold text-emerald-700">
                  {formatVnNumber(item.hiredCount)}
                </td>
                <td className="py-2.5 px-2 text-[#6e7977] whitespace-nowrap">
                  {formatVnDate(item.postedAt)}
                </td>
                <td className="py-2.5 pl-2">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                      STATUS_BADGES[item.status] || 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WidgetCard>
  );
}
