"use client";

import React from "react";
import { Card, Row, Col } from "antd";
import { ArrowUpOutlined, ArrowDownOutlined, DollarOutlined, ExperimentOutlined } from "@ant-design/icons";

export const formatIDR = (num: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
};

interface MetrikProps {
  summary: {
    totalPemasukan: number;
    totalPengeluaran: number;
    labaBersih: number;
    marginPersen: number;
    hppPerKg: number;
  };
}

export default function MetrikKeuangan({ summary }: MetrikProps) {
  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={6}>
        <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium m-0">Total Pemasukan</p>
              <h3 className="text-xl font-bold text-emerald-600 mt-1 mb-0">
                {formatIDR(summary.totalPemasukan)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
              <ArrowUpOutlined className="text-emerald-600 text-lg" />
            </div>
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium m-0">Total Pengeluaran</p>
              <h3 className="text-xl font-bold text-rose-600 mt-1 mb-0">
                {formatIDR(summary.totalPengeluaran)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
              <ArrowDownOutlined className="text-rose-600 text-lg" />
            </div>
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium m-0">Laba Bersih</p>
              <h3 className="text-xl font-bold text-gray-800 mt-1 mb-0">
                {formatIDR(summary.labaBersih)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <DollarOutlined className="text-blue-600 text-lg" />
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            Margin Bersih:{" "}
            <span className={`font-semibold ${summary.marginPersen >= 20 ? "text-emerald-600" : "text-amber-500"}`}>
              {summary.marginPersen.toFixed(1)}%
            </span>
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium m-0">HPP / kg</p>
              <h3 className="text-xl font-bold text-amber-600 mt-1 mb-0">
                {formatIDR(summary.hppPerKg)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
              <ExperimentOutlined className="text-amber-600 text-lg" />
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-500">Berdasarkan biaya pengeluaran bulan ini</div>
        </Card>
      </Col>
    </Row>
  );
}
