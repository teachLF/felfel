'use client';

import { useState } from 'react';
import {
  CategoryBreakdownItem,
  DailySeriesPoint,
  ORDER_STATUS_LABELS,
  OrderStatus,
} from '@/src/types/store.ts';

interface AnalyticsChartsProps {
  dailySeries: DailySeriesPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  statusCounts: Record<OrderStatus, number>;
}

export function AnalyticsCharts({
  dailySeries,
  categoryBreakdown,
  statusCounts,
}: AnalyticsChartsProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const maxRevenue = Math.max(
    1000,
    ...dailySeries.map((point) => point.revenue)
  );
  const maxCategoryRevenue = Math.max(
    1,
    ...categoryBreakdown.map((item) => item.revenue)
  );
  const totalStatusCount = Math.max(
    1,
    Object.values(statusCounts).reduce((sum, count) => sum + count, 0)
  );

  const chartHeight = 220;
  const chartWidth = 640;
  const padTop = 24;
  const padBottom = 36;
  const padLeft = 20;
  const padRight = 20;
  const innerHeight = chartHeight - padTop - padBottom;
  const innerWidth = chartWidth - padLeft - padRight;
  const stepX = innerWidth / Math.max(1, dailySeries.length);
  const barWidth = Math.min(44, stepX * 0.48);

  const statusOrder: { key: OrderStatus; color: string }[] = [
    { key: 'completed', color: '#16a34a' },
    { key: 'shipped', color: '#0284c7' },
    { key: 'preparing', color: '#9a3412' },
    { key: 'confirmed', color: '#d97706' },
    { key: 'pending', color: '#78716c' },
    { key: 'cancelled', color: '#dc2626' },
  ];

  const hoveredPoint =
    hoveredIndex !== null ? dailySeries[hoveredIndex] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Daily Revenue & Orders SVG Chart */}
      <div className="lg:col-span-2 bg-white border border-[#e5e5e0] rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-semibold text-[#141413]">
              أداء المبيعات والطلبات (آخر 7 أيام)
            </h3>
            <p className="text-xs text-[#57534e] mt-1">
              الإيرادات اليومية بالريال السعودي وعدد الطلبات المسجلة
            </p>
          </div>
          {hoveredPoint ? (
            <div className="text-xs bg-[#fafaf9] border border-[#e5e5e0] rounded-lg px-3 py-1.5 flex items-center gap-3 tabular-nums">
              <span className="font-semibold text-[#141413]">
                {hoveredPoint.label}
              </span>
              <span className="text-[#9a3412] font-semibold">
                {hoveredPoint.revenue.toLocaleString('en-US')} ر.س
              </span>
              <span className="text-[#57534e]">
                {hoveredPoint.ordersCount} طلبات
              </span>
            </div>
          ) : (
            <div className="text-xs text-[#57534e]">
              مرر المؤشر على الأعمدة لعرض التفاصيل
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-[220px] min-w-[460px]"
            role="img"
            aria-label="رسم بياني للمبيعات اليومية"
          >
            {/* Horizontal Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + innerHeight * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#e5e5e0"
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
              );
            })}

            {/* Bars */}
            {dailySeries.map((point, idx) => {
              const barHeight = Math.max(
                point.revenue > 0 ? 6 : 2,
                (point.revenue / maxRevenue) * innerHeight
              );
              const cx = padLeft + stepX * idx + stepX / 2;
              const x = cx - barWidth / 2;
              const y = padTop + innerHeight - barHeight;
              const isHovered = hoveredIndex === idx;

              return (
                <g
                  key={point.dateKey}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={padLeft + stepX * idx}
                    y={padTop}
                    width={stepX}
                    height={innerHeight + padBottom}
                    fill="transparent"
                  />
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={4}
                    fill={
                      point.revenue === 0
                        ? '#e5e5e0'
                        : isHovered
                          ? '#9a3412'
                          : '#141413'
                    }
                    className="transition-colors duration-150"
                  />
                  {point.ordersCount > 0 && (
                    <text
                      x={cx}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-[#57534e] text-[10px] font-mono tabular-nums"
                    >
                      {point.ordersCount}
                    </text>
                  )}
                  <text
                    x={cx}
                    y={chartHeight - 10}
                    textAnchor="middle"
                    className="fill-[#57534e] text-[11px]"
                  >
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Category Revenue & Order Status Breakdown */}
      <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 flex flex-col justify-between gap-6">
        <div>
          <h3 className="text-base font-semibold text-[#141413]">
            المبيعات حسب التصنيف
          </h3>
          <p className="text-xs text-[#57534e] mt-1 mb-4">
            توزيع الإيرادات والوحدات المباعة
          </p>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[#57534e] py-4">
              لا توجد مبيعات مسجلة بعد.
            </p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((item) => {
                const pct = Math.round(
                  (item.revenue / maxCategoryRevenue) * 100
                );
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#141413]">
                        {item.category}
                      </span>
                      <span className="text-[#57534e] tabular-nums">
                        {item.revenue.toLocaleString('en-US')} ر.س ·{' '}
                        {item.units} قطعة
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#f4f4f1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#9a3412] rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-5 border-t border-[#e5e5e0]">
          <h4 className="text-sm font-semibold text-[#141413] mb-3">
            توزيع حالات الطلبات
          </h4>
          <div className="h-2.5 w-full bg-[#f4f4f1] rounded-full overflow-hidden flex mb-3">
            {statusOrder.map(({ key, color }) => {
              const value = statusCounts[key] || 0;
              if (value === 0) return null;
              const widthPct = (value / totalStatusCount) * 100;
              return (
                <div
                  key={key}
                  style={{ width: `${widthPct}%`, backgroundColor: color }}
                  title={`${ORDER_STATUS_LABELS[key]}: ${value}`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
            {statusOrder.map(({ key, color }) => (
              <div
                key={key}
                className="flex items-center justify-between text-[#57534e]"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span>{ORDER_STATUS_LABELS[key]}</span>
                </span>
                <span className="font-semibold text-[#141413] tabular-nums">
                  {statusCounts[key] || 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
