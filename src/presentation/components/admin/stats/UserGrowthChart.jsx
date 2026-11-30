import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import WidgetCard from './WidgetCard';
import { formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';

export default function UserGrowthChart({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  return (
    <WidgetCard
      title="Tăng trưởng người dùng theo thời gian"
      subtitle="Số ứng viên mới và công ty mới đăng ký"
      icon="group_add"
      loading={loading}
      error={error}
      empty={list.length === 0}
      onRetry={onRetry}
    >
      <div className="w-full h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={list} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#6e7977' }} />
            <YAxis tick={{ fontSize: 11, fill: '#6e7977' }} allowDecimals={false} />
            <Tooltip formatter={(v) => formatVnNumber(v)} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Line
              type="monotone"
              dataKey="newCandidates"
              name="Ứng viên mới"
              stroke="#005c55"
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="newCompanies"
              name="Công ty mới"
              stroke="#4f46e5"
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </WidgetCard>
  );
}
