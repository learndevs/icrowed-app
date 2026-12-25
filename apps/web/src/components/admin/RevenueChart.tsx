"use client";

import {
  ResponsiveContainer,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Bar,
  ComposedChart,
} from "recharts";

type Point = { day: string; revenue: number; orderCount: number };

export function RevenueChart({ data }: { data: Point[] }) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[var(--muted)]">
        No data for this range.
      </div>
    );
  }
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
          <XAxis dataKey="day" tickFormatter={(d) => d.slice(5)} fontSize={11} />
          <YAxis yAxisId="left" fontSize={11} />
          <YAxis yAxisId="right" orientation="right" fontSize={11} allowDecimals={false} />
          <Tooltip
            itemStyle={{ color: "#374151" }}
            formatter={(value, name) => {
              const v = Number(value);
              return name === "Revenue"
                ? [`LKR ${v.toLocaleString()}`, "Revenue"]
                : [String(v), "Orders"];
            }}
          />
          <Legend formatter={(value) => <span className="text-xs text-gray-700">{value}</span>} />
          <Bar yAxisId="right" dataKey="orderCount" name="Orders" fill="#b8d8f2" />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="#004b87"
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
