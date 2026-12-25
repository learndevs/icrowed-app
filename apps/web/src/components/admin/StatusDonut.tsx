"use client";

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

type Slice = { status: string; count: number };

const COLORS: Record<string, string> = {
  pending: "#ffd700",
  confirmed: "#4a90c8",
  processing: "#004b87",
  shipped: "#001f3f",
  delivered: "#10b981",
  cancelled: "#ef4444",
  refunded: "#dc2626",
};

export function StatusDonut({ data }: { data: Slice[] }) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[var(--muted)]">
        No orders.
      </div>
    );
  }
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="status"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={2}
          >
            {data.map((d) => (
              <Cell key={d.status} fill={COLORS[d.status] ?? "#9ca3af"} />
            ))}
          </Pie>
          <Tooltip />
          <Legend
            wrapperStyle={{ fontSize: 11 }}
            formatter={(value) => <span className="capitalize text-gray-700">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
