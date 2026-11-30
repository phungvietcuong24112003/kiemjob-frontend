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
import { formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';

export default function TopCategoriesChart({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  return (
    <WidgetCard
      title="Top ngành nghề nhiều tin & CV nhất"
      subtitle="So sánh số tin đăng mới và lượt nộp CV theo ngành"
      icon="category"
      loading={loading}
      error={error}
      empty={list.length === 0}
      onRetry={onRetry}
    >
      <div className="w-full h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={list}
            margin={{ top: 6, right: 16, left: 10, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
            <XAxis type="number" tick={{ fontSize: 11, fill: '#6e7977' }} />
            <YAxis
              type="category"
              dataKey="categoryName"
              width={120}
              tick={{ fontSize: 11, fill: '#131b2e' }}
            />
            <Tooltip formatter={(v) => formatVnNumber(v)} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="jobCount" name="Tin tuyển dụng" fill="#005c55" radius={[0, 4, 4, 0]} />
            <Bar dataKey="applicationCount" name="Lượt nộp CV" fill="#4f46e5" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </WidgetCard>
  );
}
