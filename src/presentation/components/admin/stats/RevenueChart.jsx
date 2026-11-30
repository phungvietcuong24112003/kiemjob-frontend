import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import WidgetCard from './WidgetCard';
import { formatVnCurrency, formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';
import { exportToCsv } from '../../../../infrastructure/utils/exportCsv';

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="bg-white border border-[#eaedff] rounded-lg shadow-lg p-3 text-[12px] space-y-1">
      <div className="font-bold text-[#131b2e]">Kỳ: {label}</div>
      <div className="text-[#005c55]">Gói đẩy tin: {formatVnCurrency(row.featuredRevenue)}</div>
      <div className="text-indigo-600">Đăng tin mới: {formatVnCurrency(row.newPostRevenue)}</div>
      <div className="text-amber-600">Gia hạn tin: {formatVnCurrency(row.renewalRevenue)}</div>
      <div className="pt-1 border-t border-[#f2f3ff] font-bold text-[#131b2e]">
        Tổng: {formatVnCurrency(row.totalRevenue)} ({formatVnNumber(row.transactionCount)} GD)
      </div>
    </div>
  );
}

export default function RevenueChart({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  const handleExport = () => {
    exportToCsv(
      'doanh-thu-kiemjob.csv',
      ['Kỳ', 'Gói đẩy tin (VND)', 'Đăng tin mới (VND)', 'Gia hạn tin (VND)', 'Tổng doanh thu (VND)', 'Số giao dịch'],
      list.map((r) => [
        r.period,
        r.featuredRevenue,
        r.newPostRevenue,
        r.renewalRevenue,
        r.totalRevenue,
        r.transactionCount,
      ])
    );
  };

  return (
    <WidgetCard
      title="Doanh thu theo thời gian"
      subtitle="Phân tách theo 3 nguồn: Gói đẩy tin, Đăng tin mới, Gia hạn tin (chỉ tính giao dịch đã thanh toán, không hoàn tiền)"
      icon="monitoring"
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
      <div className="w-full h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={list} margin={{ top: 10, right: 16, left: 8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#6e7977' }} />
            <YAxis
              tick={{ fontSize: 11, fill: '#6e7977' }}
              tickFormatter={(v) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : formatVnNumber(v))}
            />
            <Tooltip content={<RevenueTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="featuredRevenue" name="Gói đẩy tin" stackId="rev" fill="#005c55" radius={[0, 0, 0, 0]} />
            <Bar dataKey="newPostRevenue" name="Đăng tin mới" stackId="rev" fill="#4f46e5" radius={[0, 0, 0, 0]} />
            <Bar dataKey="renewalRevenue" name="Gia hạn tin" stackId="rev" fill="#d97706" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </WidgetCard>
  );
}
