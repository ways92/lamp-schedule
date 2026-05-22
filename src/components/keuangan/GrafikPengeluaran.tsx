"use client";

import React from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { Card } from "antd";

interface GrafikPengeluaranProps {
  data: {
    kategori: string;
    jumlah: number;
  }[];
}

const COLORS = [
  "#2563eb", // blue
  "#16a34a", // green
  "#ea580c", // orange
  "#db2777", // pink
  "#ca8a04", // yellow-dark
  "#7c3aed", // violet
  "#0891b2", // cyan
  "#4b5563", // gray
  "#dc2626", // red
  "#059669", // emerald
];

const formatRupiahTooltip = (value: any) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
};

const formatCategoryName = (cat: string) => {
  return cat.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

export default function GrafikPengeluaran({ data }: GrafikPengeluaranProps) {
  // Ubah ke format visual
  const chartData = data
    .map((item) => ({
      name: formatCategoryName(item.kategori),
      value: item.jumlah,
    }))
    .sort((a, b) => b.value - a.value);

  if (chartData.length === 0) {
    return (
      <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md p-6 h-[320px] flex items-center justify-center">
        <span className="text-gray-400">Belum ada pengeluaran di periode ini.</span>
      </Card>
    );
  }

  return (
    <Card
      title={<span className="text-gray-800 font-bold text-base">Distribusi Pengeluaran</span>}
      className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md"
    >
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
            <XAxis type="number" hide />
            <YAxis
              dataKey="name"
              type="category"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#374151", fontSize: 12 }}
              width={100}
            />
            <Tooltip
              formatter={formatRupiahTooltip}
              contentStyle={{
                backgroundColor: "rgba(255, 255, 255, 0.9)",
                borderRadius: "8px",
                border: "1px solid #e5e7eb",
              }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={16}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
