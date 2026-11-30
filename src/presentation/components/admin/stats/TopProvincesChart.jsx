import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import WidgetCard from './WidgetCard';
import { formatVnNumber } from '../../../../infrastructure/utils/dateRangeUtils';

export default function TopProvincesChart({ data, loading, error, onRetry }) {
  const list = Array.isArray(data) ? data : [];

  return (
    <WidgetCard
      title="Top tỉnh/thành phố nhiều tin tuyển dụng"
      subtitle="Phân bố tin tuyển dụng theo địa điểm làm việc"
      icon="location_on"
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
              dataKey="provinceName"
              width={110}
              tick={{ fontSize: 11, fill: '#131b2e' }}
            />
            <Tooltip formatter={(v) => [formatVnNumber(v), 'Số tin']} />
            <Bar dataKey="jobCount" name="Số tin tuyển dụng" fill="#0f766e" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </WidgetCard>
  );
}
