"use client";

import React from "react";
import { Card } from "antd";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

interface LineData {
  bulan: string;
  laba: number;
}

interface GrafikTrenLabaProps {
  data: LineData[];
}

const formatRupiahTooltip = (value: any) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
};

export default function GrafikTrenLaba({ data }: GrafikTrenLabaProps) {
  if (!data || data.length === 0) {
    return (
      <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md p-6 h-[300px] flex items-center justify-center">
        <span className="text-gray-400">Belum ada data tren laba bersih 12 bulan terakhir.</span>
      </Card>
    );
  }

  return (
    <Card
      title={<span className="text-gray-800 font-bold text-base">Tren Laba Bersih (12 Bulan Terakhir)</span>}
      className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md"
    >
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="bulan" tickLine={false} tick={{ fill: "#6b7280", fontSize: 11 }} />
            <YAxis
              tickFormatter={(val) => `Rp ${val / 1000000}jt`}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#6b7280", fontSize: 11 }}
            />
            <Tooltip
              formatter={formatRupiahTooltip}
              contentStyle={{
                backgroundColor: "rgba(255, 255, 255, 0.9)",
                borderRadius: "8px",
                border: "1px solid #e5e7eb",
              }}
            />
            <Line
              type="monotone"
              dataKey="laba"
              stroke="#10b981"
              strokeWidth={3}
              dot={{ r: 4, fill: "#10b981", strokeWidth: 2 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
